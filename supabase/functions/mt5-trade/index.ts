import { handleOptions, json, resolveToken, clientHost, metaApiFetch } from '../_shared/metaapi.ts';

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  try {
    const body = await req.json().catch(() => ({}));
    const b = body as Record<string, unknown>;
    const token = resolveToken(req, typeof b.token === 'string' ? b.token : undefined);
    const accountId = typeof b.accountId === 'string' ? b.accountId : null;
    const region = typeof b.region === 'string' ? b.region : null;
    if (!token || !accountId) {
      return json({ error: 'missing_creds', message: 'MT5 account connection details are required.' }, 400);
    }

    const action = b.action as 'open' | 'close';
    const symbol = typeof b.symbol === 'string' ? b.symbol.toUpperCase() : 'XAUUSD';
    const lots = Number(b.lots);

    // Server-side validation: reject invalid sizes before touching the broker.
    if (!isFinite(lots) || lots < 0.01 || lots > 100) {
      return json({ error: 'invalid_lots', message: 'Trade size must be between 0.01 and 100 lots.' }, 400);
    }

    let tradeBody: Record<string, unknown>;
    if (action === 'open') {
      const side = b.side as 'buy' | 'sell';
      if (side !== 'buy' && side !== 'sell') {
        return json({ error: 'invalid_side', message: 'Side must be buy or sell.' }, 400);
      }
      const stopLoss = Number(b.stopLoss);
      const takeProfit = Number(b.takeProfit);
      tradeBody = {
        actionType: side === 'buy' ? 'ORDER_TYPE_BUY' : 'ORDER_TYPE_SELL',
        symbol,
        volume: lots,
        ...(isFinite(stopLoss) && stopLoss > 0 ? { stopLoss } : {}),
        ...(isFinite(takeProfit) && takeProfit > 0 ? { takeProfit } : {}),
        comment: 'gold-bot',
      };
    } else if (action === 'close') {
      const positionId = String(b.positionId ?? '');
      if (!positionId) {
        return json({ error: 'invalid_position', message: 'A position id is required to close a trade.' }, 400);
      }
      tradeBody = { actionType: 'POSITION_CLOSE_ID', positionId };
    } else {
      return json({ error: 'invalid_action', message: 'Unknown trade action.' }, 400);
    }

    const res = await metaApiFetch(
      `${clientHost(region)}/users/current/accounts/${encodeURIComponent(accountId)}/trade`,
      token,
      { method: 'POST', body: JSON.stringify(tradeBody) }
    );
    if (!res.ok) {
      const detail = await res.text();
      console.error('metaapi trade failed', res.status, detail.slice(0, 300));
      if (res.status === 401) {
        return json({ error: 'mt5_auth', message: 'MetaApi token was rejected. Check your token.' }, 401);
      }
      if (res.status === 404) {
        return json({ error: 'not_deployed', message: 'The MT5 account is not connected yet. Wait a minute and try again.' }, 404);
      }
      return json({ error: 'trade_rejected', message: 'The broker rejected this trade. Check available margin and symbol name.' }, 400);
    }
    const data = await res.json();
    return json({ ok: data.stringCode === 'TRADE_RETCODE_DONE', orderId: data.orderId ?? data.positionId ?? null, detail: data }, 200);
  } catch (err) {
    console.error('mt5-trade failed', err);
    return json({ error: 'internal', message: 'Could not send the trade right now.' }, 500);
  }
});
