/*
# Store MT5 broker connection details

1. New Tables
- `mt5_connection` — single-row table holding the user's MetaApi bridge settings.
  - `id` (integer, primary key, always 1)
  - `metaapi_token` (text, nullable — user's MetaApi API token; never logged)
  - `account_id` (text, nullable — MetaApi account id after connecting)
  - `region` (text, nullable — MetaApi region host hint)
  - `login` / `server` / `broker` (text, nullable — display details only)
  - `symbol` (text, default "XAUUSD" — broker symbol name to trade)
  - `mode` (text, default "paper" — "paper" or "live")
  - `connected_at` / `updated_at` (timestamps)
2. Security
- Enable RLS; anon + authenticated full access (no sign-in app; connection is
  intentionally local to the user's own deployment).
- Note: the token is stored because the browser must pass it to the edge
  functions to reach the user's MetaApi account. This is acceptable for a
  single-user self-hosted app but would need server-side secret storage in a
  multi-user deployment.
*/

CREATE TABLE IF NOT EXISTS mt5_connection (
  id integer PRIMARY KEY DEFAULT 1,
  metaapi_token text,
  account_id text,
  region text,
  login text,
  server text,
  broker text,
  symbol text NOT NULL DEFAULT 'XAUUSD',
  mode text NOT NULL DEFAULT 'paper' CHECK (mode IN ('paper','live')),
  connected_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE mt5_connection ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON mt5_connection TO anon, authenticated;

DROP POLICY IF EXISTS "mt5_connection_select" ON mt5_connection;
CREATE POLICY "mt5_connection_select" ON mt5_connection FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "mt5_connection_insert" ON mt5_connection;
CREATE POLICY "mt5_connection_insert" ON mt5_connection FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "mt5_connection_update" ON mt5_connection;
CREATE POLICY "mt5_connection_update" ON mt5_connection FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "mt5_connection_delete" ON mt5_connection;
CREATE POLICY "mt5_connection_delete" ON mt5_connection FOR DELETE
TO anon, authenticated USING (true);

INSERT INTO mt5_connection (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
