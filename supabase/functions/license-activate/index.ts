import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const KEY_RE = /^GB-PREM-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

// Quarterly premium = 90 days; ultimate = 1 year; enterprise = never expires.
function expiryFor(plan: string): string | null {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  if (plan === 'premium') return new Date(now + 90 * day).toISOString();
  if (plan === 'ultimate') return new Date(now + 365 * day).toISOString();
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (req.method !== 'POST') {
      return json({ error: 'method_not_allowed', message: 'Use POST to activate a license.' }, 405);
    }

    const body = await req.json().catch(() => ({}));
    const raw = typeof (body as Record<string, unknown>).key === 'string' ? (body as Record<string, string>).key : '';
    const key = raw.trim().toUpperCase();

    if (!KEY_RE.test(key)) {
      return json({ error: 'invalid_format', message: 'That does not look like a valid license key. It should look like GB-PREM-XXXX-XXXX-XXXX.' }, 400);
    }

    const admin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Read the plan first to compute the right expiry window.
    const { data: existing, error: fetchErr } = await admin
      .from('license_keys')
      .select('key, plan, used_at')
      .eq('key', key)
      .maybeSingle();

    if (fetchErr) {
      console.error('license lookup db error', fetchErr.message);
      return json({ error: 'internal', message: 'Activation is temporarily unavailable. Please try again.' }, 500);
    }
    if (!existing) {
      return json({ error: 'unusable_key', message: 'This license key was not found or has already been used.' }, 403);
    }

    const expiresAt = expiryFor(existing.plan);

    // Atomic single-use claim: WHERE used_at IS NULL means two concurrent
    // submissions of the same key cannot both succeed.
    const { data, error } = await admin
      .from('license_keys')
      .update({ used_at: new Date().toISOString(), activated_at: new Date().toISOString(), expires_at: expiresAt })
      .eq('key', key)
      .is('used_at', null)
      .select('key, plan, activated_at, expires_at')
      .maybeSingle();

    if (error) {
      console.error('license activation db error', error.message);
      return json({ error: 'internal', message: 'Activation is temporarily unavailable. Please try again.' }, 500);
    }

    if (!data) {
      return json(
        { error: 'unusable_key', message: 'This license key was not found or has already been used.' },
        403
      );
    }

    return json(
      {
        ok: true,
        key: data.key,
        plan: data.plan,
        activatedAt: data.activated_at,
        expiresAt: data.expires_at,
      },
      200
    );
  } catch (err) {
    console.error('license-activate failed', err);
    return json({ error: 'internal', message: 'Activation is temporarily unavailable. Please try again.' }, 500);
  }
});
