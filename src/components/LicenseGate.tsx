import { useState } from 'react';
import { KeyRound, Loader2, ShieldCheck, AlertTriangle, Crown } from 'lucide-react';

const STORAGE_KEY = 'gold-bot-license';

export function getStoredLicense(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function storeLicense(key: string) {
  try {
    localStorage.setItem(STORAGE_KEY, key);
  } catch {
    // storage unavailable; user re-enters key next visit
  }
}

export function clearLicense() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

interface Props {
  onActivated: (key: string) => void;
}

export function LicenseGate({ onActivated }: Props) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activate = async () => {
    const key = value.trim().toUpperCase();
    if (!key) {
      setError('Please enter your license key.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/license-activate`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ key }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        setError(data.message ?? 'Activation failed. Please check your key and try again.');
        return;
      }
      storeLicense(key);
      onActivated(key);
    } catch {
      setError('Could not reach the activation service. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="rounded-2xl border border-neutral-800 bg-neutral-900 shadow-2xl overflow-hidden">
          <div className="bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 text-neutral-950 px-6 py-4 flex items-center gap-2.5">
            <Crown size={18} />
            <div>
              <h1 className="font-semibold leading-tight">Premium Plan — $699</h1>
              <p className="text-xs font-medium opacity-70">One-time license activation</p>
            </div>
          </div>
          <div className="p-6 space-y-4">
            <p className="text-sm text-neutral-400 leading-relaxed">
              This is the paid Premium edition. Enter the license key from your $699 purchase to activate and verify
              your copy. Each key works exactly once.
            </p>
            <label className="block">
              <span className="text-xs text-neutral-400">License key</span>
              <div className="relative mt-1">
                <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
                <input
                  value={value}
                  onChange={(e) => setValue(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === 'Enter' && activate()}
                  placeholder="GB-PREM-XXXX-XXXX-XXXX"
                  spellCheck={false}
                  className="w-full rounded-lg bg-neutral-800 border border-neutral-700 pl-9 pr-3 py-2.5 text-sm font-mono tracking-wide focus:outline-none focus:border-amber-500/60 transition-colors"
                />
              </div>
            </label>
            {error && (
              <p className="text-xs text-red-400 flex items-start gap-1.5">
                <AlertTriangle size={13} className="shrink-0 mt-0.5" />
                {error}
              </p>
            )}
            <button
              onClick={activate}
              disabled={busy}
              className="w-full py-2.5 rounded-lg bg-amber-400 text-neutral-950 font-medium text-sm hover:bg-amber-300 disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {busy && <Loader2 size={15} className="animate-spin" />}
              {busy ? 'Activating…' : 'Activate Premium'}
            </button>
            <p className="text-xs text-neutral-600 flex items-start gap-1.5">
              <ShieldCheck size={13} className="shrink-0 mt-0.5" />
              Activation verifies your license on our server — the key stops working everywhere else once it is used
              here.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
