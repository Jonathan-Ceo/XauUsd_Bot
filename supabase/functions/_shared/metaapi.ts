// Shared MetaApi helpers for MT5 edge functions.

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export function handleOptions(req: Request): Response | null {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }
  return null;
}

const PROVISIONING_HOSTS = [
  'https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai',
  'https://mt-provisioning-api-v1.new-york.agiliumtrade.ai',
  'https://mt-provisioning-api-v1.london.agiliumtrade.ai',
  'https://mt-provisioning-api-v1.vinhill.agiliumtrade.ai',
  'https://mt-provisioning-api-v1.singapore.agiliumtrade.ai',
  'https://mt-provisioning-api-v1.frankfurt.agiliumtrade.ai',
  'https://mt-provisioning-api-v1.sydney.agiliumtrade.ai',
];
export const DEFAULT_PROVISIONING_HOST = PROVISIONING_HOSTS[0];

const CLIENT_HOSTS = [
  'https://mt-client-api-v1.agiliumtrade.agiliumtrade.ai',
  'https://mt-client-api-v1.new-york.agiliumtrade.ai',
  'https://mt-client-api-v1.london.agiliumtrade.ai',
  'https://mt-client-api-v1.singapore.agiliumtrade.ai',
  'https://mt-client-api-v1.frankfurt.agiliumtrade.ai',
  'https://mt-client-api-v1.sydney.agiliumtrade.ai',
];
export const DEFAULT_CLIENT_HOST = CLIENT_HOSTS[0];

export function provisioningHost(region?: string | null): string {
  if (!region || region === 'agiliumtrade') return DEFAULT_PROVISIONING_HOST;
  return `https://mt-provisioning-api-v1.${region}.agiliumtrade.ai`;
}

export function clientHost(region?: string | null): string {
  if (!region || region === 'agiliumtrade') return DEFAULT_CLIENT_HOST;
  return `https://mt-client-api-v1.${region}.agiliumtrade.ai`;
}

/**
 * Resolve the MetaApi auth token for this request.
 * Priority: request body/header (user connects their own account) -> MT5_TOKEN secret.
 */
export function resolveToken(req: Request, bodyToken?: string): string | null {
  const header = req.headers.get('x-metaapi-token');
  if (header) return header.trim();
  if (bodyToken) return bodyToken.trim();
  const env = Deno.env.get('MT5_TOKEN');
  return env ? env.trim() : null;
}

export async function metaApiFetch(
  url: string,
  token: string,
  init?: RequestInit
): Promise<Response> {
  return fetch(url, {
    ...init,
    headers: {
      'auth-token': token,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
}
