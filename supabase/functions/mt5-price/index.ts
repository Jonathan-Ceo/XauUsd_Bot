import { handleOptions, json, resolveToken, clientHost, metaApiFetch } from '../_shared/metaapi.ts';

const SYMBOL_ALIASES = ['XAUUSD', 'GOLD', 'XAUUSD.a', 'XAUUSD.i', 'XAUUSDm', 'XAUUSD-Z', 'GOLD.i'];

interface CacheRow {
  at: number;
  payload: unknown;
}

// Per-instance short-lived cache to respect rate limits; failures fall through to re-fetch.
const cache = new Map<string, CacheRow>();
const CACHE_MS = 4000;

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  try {
    const url = new URL(req.url);
    const symbol = url.searchParams.get('symbol') ?? 'XAUUSD';
    const accountId = url.searchParams.get('accountId');
    const region = url.searchParams.get('region');
    const token = resolveToken(req, url.searchParams.get('token') ?? undefined);
    const cacheKey = `${symbol}:${accountId ?? ''}`;
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.at < CACHE_MS) {
      return json(cached.payload);
    }

    // Path 1: broker price through MetaApi when credentials are provided.
    if (accountId && token) {
      for (const sym of [symbol, ...SYMBOL_ALIASES.filter((s) => s !== symbol)]) {
        const res = await metaApiFetch(
          `${clientHost(region)}/users/current/accounts/${encodeURIComponent(accountId)}/symbols/${encodeURIComponent(sym)}/current-price`,
          token
        );
        if (res.ok) {
          const data = await res.json();
          const payload = {
            source: 'mt5',
            symbol: sym,
            bid: data.bid ?? null,
            ask: data.ask ?? null,
            price: data.bid ?? data.ask ?? null,
            updatedAt: new Date().toISOString(),
          };
          cache.set(cacheKey, { at: Date.now(), payload });
          return json(payload);
        }
        if (res.status !== 404) {
          const errBody = await res.text();
          if (res.status === 401 || res.status === 403) {
            return json({ error: 'mt5_auth', message: 'MetaApi token was rejected. Check your token.' }, res.status);
          }
          console.error('metaapi price error', res.status, errBody.slice(0, 300));
        }
      }
      // Broker reachable but symbol name not matched: fall through to free feed below.
      return json(
        {
          source: 'unavailable',
          message: 'Connected, but no gold symbol matched on this broker. Bot orders still work; chart uses the free feed.',
        },
        200
      );
    }

    // Path 2: free public gold feed (no credentials).
    const res = await fetch('https://api.gold-api.com/price/XAU');
    if (!res.ok) {
      return json({ error: 'feed_error', message: 'Gold price feed is temporarily unavailable.' }, 502);
    }
    const data = await res.json();
    if (typeof data?.price !== 'number' || !isFinite(data.price)) {
      return json({ error: 'feed_error', message: 'Gold price feed returned an unexpected result.' }, 502);
    }
    const payload = {
      source: 'free',
      symbol: 'XAUUSD',
      bid: data.price,
      ask: data.price,
      price: data.price,
      updatedAt: data.updatedAt ?? new Date().toISOString(),
    };
    cache.set(cacheKey, { at: Date.now(), payload });
    return json(payload);
  } catch (err) {
    console.error('mt5-price failed', err);
    return json({ error: 'internal', message: 'Could not fetch gold prices right now.' }, 500);
  }
});
