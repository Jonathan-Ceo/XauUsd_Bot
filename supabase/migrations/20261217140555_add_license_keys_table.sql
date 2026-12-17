/*
# Add one-time-use license keys for Premium activation

1. New Tables
- `license_keys` — activation keys for the $699 Premium plan. Each key works
  exactly once and doubles as the user's verification.
  - `id` (uuid, primary key)
  - `key` (text, unique, the license key itself)
  - `label` (text, note about who the key was issued to)
  - `used_at` (timestamp, set when the key is activated; NULL = unused)
  - `activated_at` (timestamp, when activation happened)
  - `created_at` (timestamp)
2. Seed Data
- One initial license key is inserted with a stable explicit value:
  GB-PREM-4K7Q-X9TD-2M8F (label: "Initial Premium license").
3. Security
- Enable RLS on `license_keys`.
- anon + authenticated get SELECT only (the app checks whether its saved key
  has been activated when it loads).
- No anon writes: activation is claimed atomically by the `license-activate`
  edge function using the service role (UPDATE ... WHERE used_at IS NULL in a
  single statement, so a key cannot be used twice, even concurrently).
- service_role gets SELECT + UPDATE for that function.
*/

CREATE TABLE IF NOT EXISTS license_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  label text,
  used_at timestamptz,
  activated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE license_keys ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON license_keys TO anon, authenticated;
GRANT SELECT, UPDATE ON license_keys TO service_role;

DROP POLICY IF EXISTS "license_keys_select" ON license_keys;
CREATE POLICY "license_keys_select" ON license_keys FOR SELECT
TO anon, authenticated USING (true);

INSERT INTO license_keys (key, label)
VALUES ('GB-PREM-4K7Q-X9TD-2M8F', 'Initial Premium license')
ON CONFLICT (key) DO NOTHING;
