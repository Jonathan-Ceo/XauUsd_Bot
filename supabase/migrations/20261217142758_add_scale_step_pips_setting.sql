/*
# Add scale-step setting for the new Scaling strategy

1. Modified Tables
- `bot_settings`
  - `scale_step_pips` (numeric, default 20): how many pips in profit a position
    must move before the Scaling strategy adds the next scaled-in position.
2. Notes
- No other schema change: the strategy column is free-form text, so the new
  'scaling' strategy value needs no constraint change.
- Expiry policy (quarterly for ALL plan tiers) is applied at activation time by
  the license-activate edge function, not in the schema.
*/

ALTER TABLE bot_settings
  ADD COLUMN IF NOT EXISTS scale_step_pips numeric NOT NULL DEFAULT 20;
