/*
# Create XAUUSD trading bot tables (single-tenant, no auth)

1. New Tables
- `bot_settings` — one row holding the bot's strategy configuration.
  - `id` (integer, primary key, always 1)
  - `starting_balance` (numeric, paper trading account start)
  - `risk_percent` (numeric, % of balance risked per trade)
  - `sl_pips` (numeric, stop-loss distance in pips)
  - `tp_pips` (numeric, take-profit distance in pips)
  - `strategy` (text: "ema_cross" or "rsi_reversal")
  - `ema_fast` / `ema_slow` / `rsi_period` / `rsi_overbought` / `rsi_oversold` (numeric, indicator settings)
  - `trading_enabled` (boolean, master start/stop switch)
  - `max_open_trades` (integer, concurrent position limit)
  - `updated_at` (timestamp)
- `trades` — every position the bot opens and closes.
  - `id` (uuid, primary key)
  - `side` (text: "buy" or "sell")
  - `entry_price` / `exit_price` (numeric, gold prices)
  - `lots` (numeric, position size)
  - `stop_loss` / `take_profit` (numeric, levels attached at entry)
  - `pnl` (numeric, realized profit/loss in USD, null while open)
  - `status` (text: "open" or "closed")
  - `signal_reason` (text, human-readable why it was opened)
  - `close_reason` (text: "tp", "sl", or "manual")
  - `opened_at` / `closed_at` (timestamps)
- `price_ticks` — rolling snapshot of recent gold prices for the chart.
  - `id` (bigserial, primary key)
  - `price` (numeric, XAUUSD bid)
  - `recorded_at` (timestamp)
2. Security
- Enable RLS on all three tables.
- Grant SELECT/INSERT/UPDATE/DELETE to anon + authenticated (no sign-in; app runs as anon).
- Four separate policies per table so the anon-key frontend can operate fully.
*/

CREATE TABLE IF NOT EXISTS bot_settings (
  id integer PRIMARY KEY DEFAULT 1,
  starting_balance numeric NOT NULL DEFAULT 10000,
  risk_percent numeric NOT NULL DEFAULT 1,
  sl_pips numeric NOT NULL DEFAULT 30,
  tp_pips numeric NOT NULL DEFAULT 60,
  strategy text NOT NULL DEFAULT 'ema_cross',
  ema_fast integer NOT NULL DEFAULT 9,
  ema_slow integer NOT NULL DEFAULT 21,
  rsi_period integer NOT NULL DEFAULT 14,
  rsi_overbought numeric NOT NULL DEFAULT 70,
  rsi_oversold numeric NOT NULL DEFAULT 30,
  trading_enabled boolean NOT NULL DEFAULT false,
  max_open_trades integer NOT NULL DEFAULT 3,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  side text NOT NULL CHECK (side IN ('buy','sell')),
  entry_price numeric NOT NULL,
  exit_price numeric,
  lots numeric NOT NULL,
  stop_loss numeric NOT NULL,
  take_profit numeric NOT NULL,
  pnl numeric,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  signal_reason text NOT NULL DEFAULT '',
  close_reason text CHECK (close_reason IN ('tp','sl','manual')),
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz
);

CREATE TABLE IF NOT EXISTS price_ticks (
  id bigserial PRIMARY KEY,
  price numeric NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE bot_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE trades ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_ticks ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON bot_settings TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON trades TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON price_ticks TO anon, authenticated;
GRANT USAGE ON SEQUENCE price_ticks_id_seq TO anon, authenticated;

DROP POLICY IF EXISTS "bot_settings_select" ON bot_settings;
CREATE POLICY "bot_settings_select" ON bot_settings FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "bot_settings_insert" ON bot_settings;
CREATE POLICY "bot_settings_insert" ON bot_settings FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "bot_settings_update" ON bot_settings;
CREATE POLICY "bot_settings_update" ON bot_settings FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "bot_settings_delete" ON bot_settings;
CREATE POLICY "bot_settings_delete" ON bot_settings FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "trades_select" ON trades;
CREATE POLICY "trades_select" ON trades FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "trades_insert" ON trades;
CREATE POLICY "trades_insert" ON trades FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "trades_update" ON trades;
CREATE POLICY "trades_update" ON trades FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "trades_delete" ON trades;
CREATE POLICY "trades_delete" ON trades FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "price_ticks_select" ON price_ticks;
CREATE POLICY "price_ticks_select" ON price_ticks FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "price_ticks_insert" ON price_ticks;
CREATE POLICY "price_ticks_insert" ON price_ticks FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "price_ticks_delete" ON price_ticks;
CREATE POLICY "price_ticks_delete" ON price_ticks FOR DELETE
TO anon, authenticated USING (true);

INSERT INTO bot_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
