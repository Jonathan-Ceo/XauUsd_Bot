import { X } from 'lucide-react';
import type { Trade } from '@/lib/supabase';

interface Props {
  trades: Trade[];
  price: number;
  onClose: (trade: Trade, exitPrice: number, reason: 'tp' | 'sl' | 'manual') => void;
}

export function OpenPositions({ trades, price, onClose }: Props) {
  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-900 overflow-hidden">
      <div className="px-5 py-4 border-b border-neutral-800 flex items-center justify-between">
        <h2 className="font-medium">Open Positions</h2>
        <span className="text-xs text-neutral-500">{trades.length} active</span>
      </div>
      {trades.length === 0 ? (
        <p className="px-5 py-8 text-sm text-neutral-500 text-center">
          No open positions. Start the bot and it will trade when a signal fires.
        </p>
      ) : (
        <div className="divide-y divide-neutral-800">
          {trades.map((t) => {
            const dir = t.side === 'buy' ? 1 : -1;
            const floating = (price - Number(t.entry_price)) * dir * Number(t.lots) * 100;
            const profitable = floating >= 0;
            return (
              <div key={t.id} className="px-5 py-3.5 flex flex-wrap items-center gap-4 hover:bg-neutral-800/40 transition-colors">
                <span
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold uppercase tracking-wide ${
                    t.side === 'buy'
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-red-500/15 text-red-400'
                  }`}
                >
                  {t.side}
                </span>
                <div className="text-sm">
                  <div className="font-mono tabular-nums">entry ${Number(t.entry_price).toFixed(2)}</div>
                  <div className="text-xs text-neutral-500">{Number(t.lots).toFixed(2)} lots</div>
                </div>
                <div className="text-sm font-mono tabular-nums text-neutral-400">
                  <span className="text-red-400/80">SL ${Number(t.stop_loss).toFixed(2)}</span>
                  {' · '}
                  <span className="text-emerald-400/80">TP ${Number(t.take_profit).toFixed(2)}</span>
                </div>
                <div className="flex-1 min-w-40 text-xs text-neutral-500 hidden md:block">{t.signal_reason}</div>
                <div className={`font-mono text-sm font-semibold tabular-nums ${profitable ? 'text-emerald-400' : 'text-red-400'}`}>
                  {floating >= 0 ? '+' : ''}${floating.toFixed(2)}
                </div>
                <button
                  onClick={() => onClose(t, price, 'manual')}
                  className="p-2 rounded-lg text-neutral-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                  title="Close position"
                >
                  <X size={16} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
