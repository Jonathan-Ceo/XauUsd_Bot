import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

export interface BotSettings {
  id: number;
  starting_balance: number;
  risk_percent: number;
  sl_pips: number;
  tp_pips: number;
  strategy: 'ema_cross' | 'rsi_reversal' | 'scaling';
  ema_fast: number;
  ema_slow: number;
  rsi_period: number;
  rsi_overbought: number;
  rsi_oversold: number;
  scale_step_pips: number;
  trading_enabled: boolean;
  max_open_trades: number;
  updated_at: string;
}

export interface Trade {
  id: string;
  side: 'buy' | 'sell';
  entry_price: number;
  exit_price: number | null;
  lots: number;
  stop_loss: number;
  take_profit: number;
  pnl: number | null;
  status: 'open' | 'closed';
  signal_reason: string;
  close_reason: 'tp' | 'sl' | 'manual' | null;
  opened_at: string;
  closed_at: string | null;
}

export interface PriceTick {
  id: number;
  price: number;
  recorded_at: string;
}
