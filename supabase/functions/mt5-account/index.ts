import { handleOptions, json, resolveToken, provisioningHost, metaApiFetch } from '../_shared/metaapi.ts';

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  try {
    const url = new URL(req.url);
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const token = resolveToken(req, (body as Record<string, unknown>).token as string | undefined);
    if (!token) {
      return json({ error: 'missing_token', message: 'A MetaApi token is required to connect an account.' }, 400);
    }

    // POST: connect an MT5 account (provision + deploy on MetaApi).
    if (req.method === 'POST') {
      const { login, password, server, name } = body as Record<string, string>;
      if (!login || !password || !server) {
        return json({ error: 'missing_fields', message: 'MT5 login, server, and password are all required.' }, 400);
      }
      const createRes = await metaApiFetch(`${provisioningHost(null)}/users/current/accounts`, token, {
        method: 'POST',
        body: JSON.stringify({
          login: String(login).trim(),
          password: String(password),
          name: name ? String(name).slice(0, 60) : 'Gold Bot',
          server: String(server).trim(),
          platform: 'mt5',
          magic: 100245,
        }),
      });
      if (!createRes.ok) {
        const detail = await createRes.text();
        console.error('metaapi create account failed', createRes.status, detail.slice(0, 300));
        if (createRes.status === 401) {
          return json({ error: 'mt5_auth', message: 'MetaApi token was rejected. Check your token.' }, 401);
        }
        return json({ error: 'mt5_rejected', message: 'MetaApi could not add this MT5 account. Check login, server name, and password (investor password is enough for read-only).' }, 400);
      }
      const account = await createRes.json();
      const accountId = account.id as string;
      // Deploy starts the cloud terminal; first connection can take a couple of minutes.
      await metaApiFetch(
        `${provisioningHost(null)}/users/current/accounts/${encodeURIComponent(accountId)}/deploy`,
        token,
        { method: 'POST' }
      );
      return json({ accountId, state: account.state ?? 'DEPLOYED' }, 201);
    }

    // GET: read account info + connection status for an existing account.
    const accountId = url.searchParams.get('accountId');
    if (!accountId) {
      return json({ error: 'missing_account', message: 'accountId is required.' }, 400);
    }
    const region = url.searchParams.get('region');

    const infoRes = await metaApiFetch(
      `${provisioningHost(region)}/users/current/accounts/${encodeURIComponent(accountId)}/account-information`,
      token
    );
    if (!infoRes.ok) {
      const detail = await infoRes.text();
      console.error('metaapi account-info failed', infoRes.status, detail.slice(0, 300));
      if (infoRes.status === 401) {
        return json({ error: 'mt5_auth', message: 'MetaApi token was rejected. Check your token.' }, 401);
      }
      if (infoRes.status === 404) {
        return json({ error: 'not_deployed', message: 'The account is still connecting. Try again in a minute.' }, 404);
      }
      return json({ error: 'mt5_error', message: 'Could not read the MT5 account right now.' }, 502);
    }
    const info = await infoRes.json();
    return json({
      login: info.login,
      server: info.server,
      broker: info.broker ?? null,
      currency: info.currency ?? 'USD',
      balance: info.balance ?? null,
      equity: info.equity ?? null,
      margin: info.margin ?? null,
      freeMargin: info.freeMargin ?? null,
      leverage: info.leverage ?? null,
      connected: true,
    });
  } catch (err) {
    console.error('mt5-account failed', err);
    return json({ error: 'internal', message: 'Could not reach the MT5 connection service right now.' }, 500);
  }
});
