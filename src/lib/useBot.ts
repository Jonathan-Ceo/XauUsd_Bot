import { useEffect, useRef, useState, useCallback } from 'react';
import { supabase } from './supabase';
import type { BotSettings, Trade } from './supabase';
import { checkSignal } from './indicators';
import type { Mt5Connection } from '@/components/ConnectModal';

// XAUUSD: 1 pip = $0.10; 1 standard lot = 100 oz → $1 move × 1 lot = $100.
const PIP_VALUE_PER_LOT = 10;
const PIP_SIZE = 0.1;
const ENGINE_TICK_MS = 3000;

export function useBot(
  settings: BotSettings,
  settingsLoaded: boolean,
  price: number,
  priceHistory: number[],
  connection: Mt5Connection | null
) {
  const [openTrades, setOpenTrades] = useState<Trade[]>([]);
  const [closedTrades, setClosedTrades] = useState<Trade[]>([]);
  const [lastSignal, setLastSignal] = useState<string | null>(null);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const connectionRef = useRef(connection);
  connectionRef.current = connection;
  const priceRef = useRef(price);
  priceRef.current = price;
  const historyRef = useRef(priceHistory);
  historyRef.current = priceHistory;
  const openTradesRef = useRef(openTrades);
  openTradesRef.current = openTrades;

  const sendLiveOrder = useCallback(
    async (action: 'open' | 'close', payload: Record<string, unknown>): Promise<boolean> => {
      const conn = connectionRef.current;
      if (!conn || conn.mode !== 'live' || !conn.metaapi_token || !conn.account_id) return true;
      try {
        const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/mt5-trade`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            token: conn.metaapi_token,
            accountId: conn.account_id,
            region: conn.region,
            symbol: conn.symbol,
            action,
            ...payload,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.error || data.ok === false) {
          setLastSignal(data.message ?? 'The broker rejected this order.');
          return false;
        }
        return true;
      } catch {
        setLastSignal('Could not reach the broker. Order not sent.');
        return false;
      }
    },
    []
  );

  const openTrade = useCallback(
    async (side: 'buy' | 'sell', reason: string) => {
      const s = settingsRef.current;
      const entry = priceRef.current;
      if (!entry) return;
      const dir = side === 'buy' ? 1 : -1;
      const sl = Number((entry - dir * Number(s.sl_pips) * PIP_SIZE).toFixed(2));
      const tp = Number((entry + dir * Number(s.tp_pips) * PIP_SIZE).toFixed(2));
      const riskDollars = (Number(s.starting_balance) * Number(s.risk_percent)) / 100;
      const lots = Number(Math.max(0.01, riskDollars / (Number(s.sl_pips) * PIP_VALUE_PER_LOT)).toFixed(2));

      const liveOk = await sendLiveOrder('open', { side, lots, stopLoss: sl, takeProfit: tp });
      if (!liveOk) return;

      const { data, error } = await supabase
        .from('trades')
        .insert({
          side,
          entry_price: entry,
          lots,
          stop_loss: sl,
          take_profit: tp,
          status: 'open',
          signal_reason: reason,
        })
        .select()
        .maybeSingle();
      if (error || !data) {
        setLastSignal('Could not record the trade in the database.');
        return;
      }
      setOpenTrades((t) => [...t, data as Trade]);
      setLastSignal(`${side.toUpperCase()} ${lots} lots @ ${entry.toFixed(2)} — ${reason}`);
    },
    [sendLiveOrder]
  );

  const closeTrade = useCallback(
    async (trade: Trade, exitPrice: number, reason: 'tp' | 'sl' | 'manual') => {
      const dir = trade.side === 'buy' ? 1 : -1;
      const pnl = Number(((exitPrice - Number(trade.entry_price)) * dir * Number(trade.lots) * 100).toFixed(2));

      const liveOk = await sendLiveOrder('close', { positionId: trade.id });
      if (!liveOk) return;

      const { data, error } = await supabase
        .from('trades')
        .update({
          status: 'closed',
          exit_price: exitPrice,
          pnl,
          close_reason: reason,
          closed_at: new Date().toISOString(),
        })
        .eq('id', trade.id)
        .select()
        .maybeSingle();
      if (error || !data) {
        setLastSignal('Could not update the trade record.');
        return;
      }
      setOpenTrades((t) => t.filter((x) => x.id !== trade.id));
      setClosedTrades((c) => [data as Trade, ...c]);
      setLastSignal(`Closed ${trade.side.toUpperCase()} ${reason.toUpperCase()} — P/L ${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}`);
    },
    [sendLiveOrder]
  );

  const openTradeRef = useRef(openTrade);
  openTradeRef.current = openTrade;
  const closeTradeRef = useRef(closeTrade);
  closeTradeRef.current = closeTrade;

  const engineTick = useCallback(() => {
    const s = settingsRef.current;
    if (!s.trading_enabled) return;
    const current = priceRef.current;
    if (!current) return;

    for (const t of openTradesRef.current) {
      if (t.side === 'buy') {
        if (current <= Number(t.stop_loss)) closeTradeRef.current(t, Number(t.stop_loss), 'sl');
        else if (current >= Number(t.take_profit)) closeTradeRef.current(t, Number(t.take_profit), 'tp');
      } else {
        if (current >= Number(t.stop_loss)) closeTradeRef.current(t, Number(t.stop_loss), 'sl');
        else if (current <= Number(t.take_profit)) closeTradeRef.current(t, Number(t.take_profit), 'tp');
      }
    }

    if (openTradesRef.current.length < Number(s.max_open_trades)) {
      const signal = checkSignal(historyRef.current, s.strategy, {
        ema_fast: Number(s.ema_fast),
        ema_slow: Number(s.ema_slow),
        rsi_period: Number(s.rsi_period),
        rsi_overbought: Number(s.rsi_overbought),
        rsi_oversold: Number(s.rsi_oversold),
        scale_step_pips: Number(s.scale_step_pips ?? 20),
      });
      if (signal) {
        if (s.strategy === 'scaling') {
          // Scaling adds to a winning position in the same direction instead
          // of blocking it; new entries only when the last one is in profit
          // by at least one step.
          const step = Number(s.scale_step_pips ?? 20) * 0.1;
          const sameSide = openTradesRef.current.filter((t) => t.side === signal.action);
          const canScale = sameSide.length === 0 || sameSide.some((t) => {
            const dir = signal.action === 'buy' ? 1 : -1;
            return (current - Number(t.entry_price)) * dir >= step;
          });
          const opposite = openTradesRef.current.some((t) => t.side !== signal.action);
          if (canScale && !opposite) {
            openTradeRef.current(signal.action, `${signal.reason} · scaled add-on #${sameSide.length + 1}`);
          }
        } else if (!openTradesRef.current.some((t) => t.side === signal.action)) {
          openTradeRef.current(signal.action, signal.reason);
        }
      }
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(engineTick, ENGINE_TICK_MS);
    return () => clearInterval(timer);
  }, [engineTick]);

  useEffect(() => {
    if (!settingsLoaded) return;
    (async () => {
      const [{ data: open }, { data: closed }] = await Promise.all([
        supabase.from('trades').select('*').eq('status', 'open').order('opened_at', { ascending: false }),
        supabase.from('trades').select('*').eq('status', 'closed').order('closed_at', { ascending: false }).limit(100),
      ]);
      if (open) setOpenTrades(open as Trade[]);
      if (closed) setClosedTrades(closed as Trade[]);
    })();
  }, [settingsLoaded]);

  const resetDemo = useCallback(async () => {
    // Close open positions at current price (so equity math stays consistent),
    // then delete all trade history for a fresh demo start.
    const current = priceRef.current;
    for (const t of openTradesRef.current) {
      await closeTradeRef.current(t, current, 'manual');
    }
    const { error } = await supabase.from('trades').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (error) {
      setLastSignal('Could not reset the demo account. Please try again.');
      return;
    }
    setOpenTrades([]);
    setClosedTrades([]);
    setLastSignal('Demo account reset — balance restored to starting value.');
  }, []);

  const startingBalance = Number(settings.starting_balance);
  const realized = closedTrades.reduce((sum, t) => sum + Number(t.pnl ?? 0), 0);
  const balance = startingBalance + realized;
  const floatingPnl = openTrades.reduce((sum, t) => {
    const dir = t.side === 'buy' ? 1 : -1;
    return sum + (price - Number(t.entry_price)) * dir * Number(t.lots) * 100;
  }, 0);

  return {
    openTrades,
    closedTrades,
    balance,
    equity: balance + floatingPnl,
    floatingPnl,
    realized,
    lastSignal,
    openTrade,
    closeTrade,
    resetDemo,
  };
}
