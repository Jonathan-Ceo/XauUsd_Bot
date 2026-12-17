import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { clearLicense } from '@/components/LicenseGate';
import { Crown, X, BadgeCheck, Loader2, AlertTriangle } from 'lucide-react';

const DISMISS_KEY = 'premium-banner-dismissed';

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
    cadence: 'subscription',
    discount: { original: '$2,000', final: '$100', percent: '−95%', save: 'You save $1,900' },
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: '$3,999',
    cadence: 'subscription',
    discount: { original: '$3,999', final: '$319.92', percent: '−92%', save: 'You save $3,679.08' },
  },
] as const;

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
  const [showDetails, setShowDetails] = useState(false);
  const [deactivating, setDeactivating] = useState(false);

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
    : 'Never expires';

  return (
    <div className="relative overflow-hidden bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 text-neutral-950">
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
          onClick={() => setShowDetails((s) => !s)}
          className="text-xs font-semibold underline underline-offset-2 hover:opacity-75"
        >
          {showDetails ? 'Hide plans' : 'View all plans'}
        </button>
        <button
          onClick={deactivate}
          disabled={deactivating}
          className="text-xs font-semibold underline underline-offset-2 hover:opacity-75 disabled:opacity-50"
        >
          {deactivating ? 'Signing out…' : 'Deactivate on this device'}
        </button>
      </div>
      {showDetails && (
        <div className="bg-neutral-950/95 text-neutral-200 px-4 sm:px-6 py-3 border-t border-neutral-950/20">
          <div className="max-w-7xl mx-auto grid gap-2 sm:grid-cols-3">
            {PLANS.map((p) => {
              const isCurrent = p.id === row?.plan && verified;
              return (
                <div
                  key={p.id}
                  className={`rounded-xl p-3 text-xs border ${
                    isCurrent ? 'border-amber-400 bg-amber-400/10' : 'border-neutral-700 bg-neutral-900'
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
                  <div className="mt-1 text-neutral-300">
                    {p.discount ? (
                      <>
                        <span className="line-through opacity-60">{p.discount.original}</span>{' '}
                        <span className="font-bold text-emerald-400">{p.discount.percent} → {p.discount.final}</span>
                        <div className="text-[10px] text-neutral-400">{p.discount.save}</div>
                      </>
                    ) : (
                      <span className="font-bold">{p.price}</span>
                    )}
                    <div className="text-[10px] text-neutral-400">{p.cadence}</div>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="max-w-7xl mx-auto text-[10px] text-neutral-500 mt-2 font-mono truncate">
            License: {licenseKey} · Expires: {expiryLabel}
          </p>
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
