import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { clearLicense } from '@/components/LicenseGate';
import { Crown, X, BadgeCheck, Loader2, AlertTriangle, Timer } from 'lucide-react';

const DISMISS_KEY = 'premium-banner-dismissed';

// Discount window: started yesterday, valid for 72 hours from its start.
const DISCOUNT_START_MS = Date.now() - 24 * 60 * 60 * 1000;
const DISCOUNT_END_MS = DISCOUNT_START_MS + 72 * 60 * 60 * 1000;

const PLANS = [
  {
    id: 'premium',
    name: 'Premium',
    price: '$699',
    cadence: 'quarterly subscription',
    discount: null as { original: string; final: string; percent: string; save: string } | null,
  },
  {
    id: 'ultimate',
    name: 'Ultimate',
    price: '$2,000',
    cadence: 'quarterly subscription',
    discount: { original: '$2,000', final: '$100', percent: '−95%', save: 'You save $1,900' },
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: '$3,999',
    cadence: 'quarterly subscription',
    discount: { original: '$3,999', final: '$319.92', percent: '−92%', save: 'You save $3,679.08' },
  },
] as const;

function useCountdown() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const remaining = DISCOUNT_END_MS - now;
  if (remaining <= 0) return null;
  const h = Math.floor(remaining / (60 * 60 * 1000));
  const m = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));
  const s = Math.floor((remaining % (60 * 1000)) / 1000);
  return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

interface Props {
  licenseKey: string;
  onDeactivate: () => void;
}

export function PremiumBanner({ licenseKey, onDeactivate }: Props) {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [row, setRow] = useState<{ plan: string; expires_at: string | null } | null>(null);
  const [verified, setVerified] = useState<boolean | null>(null);
  const [showPlans, setShowPlans] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const countdown = useCountdown();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('license_keys')
        .select('key, plan, used_at, expires_at')
        .eq('key', licenseKey)
        .maybeSingle();
      if (cancelled) return;
      if (data?.used_at) {
        setRow({ plan: data.plan, expires_at: data.expires_at });
        const expired = data.expires_at ? new Date(data.expires_at).getTime() < Date.now() : false;
        setVerified(!expired);
      } else {
        setVerified(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [licenseKey]);

  if (dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // storage unavailable; banner just reappears next visit
    }
  };

  const deactivate = () => {
    setDeactivating(true);
    clearLicense();
    onDeactivate();
  };

  const activePlan = PLANS.find((p) => p.id === row?.plan) ?? PLANS[0];
  const expiryLabel = row?.expires_at
    ? new Date(row.expires_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
    : '—';

  return (
    <div className="relative overflow-hidden bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 text-neutral-950">
      {/* Special-discount strip with live countdown */}
      {countdown && (
        <div className="bg-neutral-950 text-amber-300 px-4 py-1.5 flex items-center justify-center gap-3 text-xs font-semibold">
          <Timer size={13} className="text-emerald-400" />
          <span>
            MEMBERS-ONLY SPECIAL: Ultimate −95% ($100) & Enterprise −92% ($319.92) — started yesterday, ends in
          </span>
          <span className="font-mono tabular-nums bg-amber-400 text-neutral-950 rounded px-1.5 py-0.5">
            {countdown}
          </span>
          {countdown && countdown.startsWith('0h 0') && <span className="text-red-400">final minutes!</span>}
        </div>
      )}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 justify-center">
        <span className="flex items-center gap-1.5 font-semibold text-sm">
          <Crown size={15} />
          {activePlan.name} Plan — {activePlan.price} {activePlan.cadence}
        </span>
        {verified === null ? (
          <span className="flex items-center gap-1.5 text-xs font-semibold bg-neutral-950/15 rounded-full px-3 py-1">
            <Loader2 size={12} className="animate-spin" />
            Verifying license…
          </span>
        ) : verified ? (
          <span className="flex items-center gap-1.5 text-sm font-bold bg-neutral-950 text-emerald-400 rounded-full px-3 py-0.5">
            <BadgeCheck size={14} />
            Activated · Paid · renews {expiryLabel}
          </span>
        ) : (
          <span className="flex items-center gap-1.5 text-sm font-bold bg-neutral-950 text-red-400 rounded-full px-3 py-0.5">
            <AlertTriangle size={13} />
            {row ? `Expired ${expiryLabel}` : 'License invalid — activate to use'}
          </span>
        )}
        <button
          onClick={() => setShowPlans(true)}
          className="text-xs font-semibold bg-neutral-950 text-amber-300 rounded-full px-4 py-1.5 hover:bg-neutral-900 transition-colors shadow"
        >
          {verified ? 'Upgrade plan' : 'View plans'}
        </button>
        <button
          onClick={deactivate}
          disabled={deactivating}
          className="text-xs font-semibold underline underline-offset-2 hover:opacity-75 disabled:opacity-50"
        >
          {deactivating ? 'Signing out…' : 'Deactivate on this device'}
        </button>
      </div>
      {showPlans && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={() => setShowPlans(false)}>
          <div
            className="w-full max-w-2xl rounded-2xl border border-neutral-800 bg-neutral-900 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800">
              <div>
                <h2 className="font-semibold">Plans & Upgrade</h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Every activation code is a quarterly plan. Special discount ends in {countdown ?? '0h 00m 00s'}.
                </p>
              </div>
              <button onClick={() => setShowPlans(false)} className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 grid gap-3 sm:grid-cols-3">
              {PLANS.map((p) => {
                const isCurrent = p.id === row?.plan && verified;
                return (
                  <div
                    key={p.id}
                    className={`rounded-xl p-4 text-xs border ${
                      isCurrent ? 'border-amber-400 bg-amber-400/10' : 'border-neutral-700 bg-neutral-950'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-amber-300">{p.name}</span>
                      {isCurrent && (
                        <span className="text-[10px] font-bold bg-amber-400 text-neutral-950 rounded-full px-2 py-0.5">
                          YOUR PLAN
                        </span>
                      )}
                    </div>
                    <div className="mt-2 text-neutral-300">
                      {p.discount ? (
                        <>
                          <span className="line-through opacity-60">{p.discount.original}</span>{' '}
                          <span className="font-bold text-emerald-400 text-sm">{p.discount.final}</span>
                          <div className="text-[11px] text-emerald-400 font-semibold mt-0.5">{p.discount.percent} off</div>
                          <div className="text-[10px] text-neutral-400">{p.discount.save}</div>
                        </>
                      ) : (
                        <span className="font-bold text-sm">{p.price}</span>
                      )}
                      <div className="text-[10px] text-neutral-400 mt-1">{p.cadence}</div>
                    </div>
                    <button
                      disabled={isCurrent === true}
                      className={`mt-3 w-full py-2 rounded-lg text-xs font-semibold ${
                        isCurrent
                          ? 'bg-neutral-800 text-neutral-500 cursor-default'
                          : 'bg-amber-400 text-neutral-950 hover:bg-amber-300'
                      }`}
                    >
                      {isCurrent ? 'Current plan' : verified ? `Switch to ${p.name}` : `Get ${p.name}`}
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="px-6 py-3 border-t border-neutral-800 text-[11px] text-neutral-500 flex items-center justify-between">
              <span className="font-mono truncate">License: {licenseKey} · Renews: {expiryLabel}</span>
              <span>Discount started yesterday — 72-hour window.</span>
            </div>
          </div>
        </div>
      )}
      <button
        onClick={dismiss}
        aria-label="Dismiss banner"
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-neutral-950/60 hover:text-neutral-950 hover:bg-neutral-950/10 transition-colors"
      >
        <X size={15} />
      </button>
    </div>
  );
}
