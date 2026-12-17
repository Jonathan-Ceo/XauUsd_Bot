/*
# Add license plan tiers, expiration, and 5 new Premium keys

1. Modified Tables
- `license_keys`
  - `plan` (text, default 'premium'): which tier the key unlocks —
    'premium' ($699 quarterly), 'ultimate' ($2,000 with 95% members
    discount = $100), 'enterprise' ($3,999 with 92% discount = $319.92).
  - `expires_at` (timestamp, nullable): when the activation stops being valid.
    Set at activation time: premium = +90 days (quarterly), ultimate = +365
    days, enterprise = never (NULL).
2. Seed Data
- Five new one-time Premium license keys inserted with explicit values.
3. Security
- Same policy shape as before: anon/authenticated SELECT only; the
  license-activate edge function claims keys with the service role.
*/

ALTER TABLE license_keys
  ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'premium'
    CHECK (plan IN ('premium','ultimate','enterprise')),
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;

INSERT INTO license_keys (key, label, plan) VALUES
  ('GB-PREM-7R2W-K5ND-8QZ3', 'Premium license batch 2', 'premium'),
  ('GB-PREM-9HTC-3XLM-6YB7', 'Premium license batch 2', 'premium'),
  ('GB-PREM-2VJF-8SPW-4KQ9', 'Premium license batch 2', 'premium'),
  ('GB-PREM-6DMG-5TNR-7ZC2', 'Premium license batch 2', 'premium'),
  ('GB-PREM-4WNK-9HXP-3FV8', 'Premium license batch 2', 'premium')
ON CONFLICT (key) DO NOTHING;
