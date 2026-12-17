/*
# Add trim_price_ticks helper function

1. New Functions
- `trim_price_ticks()` — deletes all but the newest 200 rows from `price_ticks`
  so the price-snapshot table stays small over time.
2. Security
- Function is SECURITY DEFINER so the anon-key frontend can run it.
- EXECUTE revoked from public/anon, granted to anon + authenticated as needed.
  The frontend calls it, so EXECUTE granted to anon and authenticated.
*/

CREATE OR REPLACE FUNCTION trim_price_ticks()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM price_ticks
  WHERE id NOT IN (
    SELECT id FROM price_ticks ORDER BY recorded_at DESC LIMIT 200
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION trim_price_ticks() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION trim_price_ticks() TO anon, authenticated;
