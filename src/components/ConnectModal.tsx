import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { X, ShieldCheck, Loader2, AlertTriangle } from 'lucide-react';

export interface Mt5Connection {
  metaapi_token: string | null;
  account_id: string | null;
  region: string | null;
  login: string | null;
  server: string | null;
  broker: string | null;
  symbol: string;
  mode: 'paper' | 'live';
  connected_at: string | null;
  equity?: number | null;
}

interface Props {
  connection: Mt5Connection | null;
  onClose: () => void;
  onSaved: (c: Mt5Connection) => void;
}

export function ConnectModal({ connection, onClose, onSaved }: Props) {
  const [step, setStep] = useState<'token' | 'credentials' | 'connecting' | 'done'>(
    connection?.account_id ? 'done' : connection?.metaapi_token ? 'credentials' : 'token'
  );
  const [token, setToken] = useState(connection?.metaapi_token ?? '');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [server, setServer] = useState('');
  const [symbol, setSymbol] = useState(connection?.symbol ?? 'XAUUSD');
  const [mode, setMode] = useState<'paper' | 'live'>(connection?.mode ?? 'paper');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const saveToken = () => {
    if (!token.trim()) {
      setError('Please paste your MetaApi token first.');
      return;
    }
    setError(null);
    setStep('credentials');
  };

  const connect = async () => {
    if (!login.trim() || !password || !server.trim()) {
      setError('Your MT5 login, password, and server name are all required.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/mt5-account`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token: token.trim(),
          login: login.trim(),
          password,
          server: server.trim(),
          name: 'Gold Bot',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        setError(data.message ?? 'Could not connect the account. Please double-check the details.');
        return;
      }
      const record: Mt5Connection = {
        metaapi_token: token.trim(),
        account_id: data.accountId,
        region: null,
        login: login.trim(),
        server: server.trim(),
        broker: null,
        symbol: symbol.trim().toUpperCase(),
        mode,
        connected_at: new Date().toISOString(),
      };
      const { error: dbError } = await supabase
        .from('mt5_connection')
        .upsert({ ...record, id: 1, updated_at: new Date().toISOString() });
      if (dbError) {
        setError('Connected, but saving the connection locally failed. Please retry.');
        return;
      }
      onSaved(record);
      setStep('done');
    } catch {
      setError('Could not reach the connection service. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    setBusy(true);
    try {
      await supabase.from('mt5_connection').update({
        metaapi_token: null,
        account_id: null,
        region: null,
        login: null,
        server: null,
        broker: null,
        connected_at: null,
        mode: 'paper',
        updated_at: new Date().toISOString(),
      }).eq('id', 1);
      onSaved({
        metaapi_token: null,
        account_id: null,
        region: null,
        login: null,
        server: null,
        broker: null,
        symbol: 'XAUUSD',
        mode: 'paper',
        connected_at: null,
      });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-2xl border border-neutral-800 bg-neutral-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800">
          <h2 className="font-semibold">Connect MT5 Account</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800">
            <X size={18} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {step === 'done' ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4">
                <ShieldCheck className="text-emerald-400 shrink-0 mt-0.5" size={18} />
                <div className="text-sm">
                  <p className="text-emerald-300 font-medium">Account connected</p>
                  <p className="text-neutral-400 mt-1">
                    {connection?.login} on {connection?.server}
                  </p>
                  <p className="text-neutral-500 text-xs mt-1">
                    Trading symbol: {connection?.symbol} · mode: {connection?.mode === 'live' ? 'LIVE' : 'paper'}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs text-neutral-400">Broker symbol</span>
                  <input
                    value={symbol}
                    onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                    className="mt-1 w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm font-mono focus:outline-none focus:border-amber-500/60"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-neutral-400">Trading mode</span>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as 'paper' | 'live')}
                    className="mt-1 w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm focus:outline-none focus:border-amber-500/60"
                  >
                    <option value="paper">Paper (no real orders)</option>
                    <option value="live">Live (real orders)</option>
                  </select>
                </label>
              </div>
              <button
                onClick={async () => {
                  const record = { ...connection!, symbol: symbol.trim().toUpperCase(), mode };
                  await supabase.from('mt5_connection').update({
                    symbol: record.symbol,
                    mode: record.mode,
                    updated_at: new Date().toISOString(),
                  }).eq('id', 1);
                  onSaved(record);
                  onClose();
                }}
                className="w-full py-2.5 rounded-lg bg-amber-400 text-neutral-950 font-medium text-sm hover:bg-amber-300"
              >
                Save preferences
              </button>
              <button
                onClick={disconnect}
                disabled={busy}
                className="w-full py-2.5 rounded-lg border border-red-500/40 text-red-400 text-sm hover:bg-red-500/10 disabled:opacity-50"
              >
                Disconnect account
              </button>
            </div>
          ) : step === 'token' ? (
            <div className="space-y-4">
              <p className="text-sm text-neutral-400 leading-relaxed">
                Real MT5 trading runs through{' '}
                <a
                  href="https://app.metaapi.cloud/sign-up"
                  target="_blank"
                  rel="noreferrer"
                  className="text-amber-300 underline underline-offset-2"
                >
                  MetaApi
                </a>
                , a secure cloud bridge. Create a free account, then copy your API token from the dashboard and paste it
                below.
              </p>
              <label className="block">
                <span className="text-xs text-neutral-400">MetaApi API token</span>
                <textarea
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  rows={3}
                  placeholder="eyJhbGciOi..."
                  className="mt-1 w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-xs font-mono focus:outline-none focus:border-amber-500/60 resize-none"
                />
              </label>
              {error && <p className="text-xs text-red-400">{error}</p>}
              <button
                onClick={saveToken}
                className="w-full py-2.5 rounded-lg bg-amber-400 text-neutral-950 font-medium text-sm hover:bg-amber-300"
              >
                Continue
              </button>
              <p className="text-xs text-neutral-600 flex items-start gap-1.5">
                <ShieldCheck size={13} className="shrink-0 mt-0.5" />
                Your token is sent only to your private server functions and stored in your own database.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {mode === 'live' && (
                <div className="flex items-start gap-2 rounded-lg bg-amber-500/10 border border-amber-500/30 p-3">
                  <AlertTriangle size={15} className="text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-300">
                    Double-check you are entering a demo account if you do not intend to trade real funds yet.
                  </p>
                </div>
              )}
              <label className="block">
                <span className="text-xs text-neutral-400">MT5 login number</span>
                <input
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                  inputMode="numeric"
                  placeholder="e.g. 51234567"
                  className="mt-1 w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm font-mono focus:outline-none focus:border-amber-500/60"
                />
              </label>
              <label className="block">
                <span className="text-xs text-neutral-400">MT5 password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Investor (read-only) or master password"
                  className="mt-1 w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm focus:outline-none focus:border-amber-500/60"
                />
              </label>
              <label className="block">
                <span className="text-xs text-neutral-400">Broker server name</span>
                <input
                  value={server}
                  onChange={(e) => setServer(e.target.value)}
                  placeholder="e.g. ICMarketsSC-Demo"
                  className="mt-1 w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm focus:outline-none focus:border-amber-500/60"
                />
              </label>
              <label className="block">
                <span className="text-xs text-neutral-400">Gold symbol on your broker</span>
                <input
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                  placeholder="XAUUSD"
                  className="mt-1 w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm font-mono focus:outline-none focus:border-amber-500/60"
                />
              </label>
              <label className="block">
                <span className="text-xs text-neutral-400">Trading mode</span>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as 'paper' | 'live')}
                  className="mt-1 w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm focus:outline-none focus:border-amber-500/60"
                >
                  <option value="paper">Paper (no real orders)</option>
                  <option value="live">Live (real orders)</option>
                </select>
              </label>
              {error && <p className="text-xs text-red-400">{error}</p>}
              <button
                onClick={connect}
                disabled={busy}
                className="w-full py-2.5 rounded-lg bg-amber-400 text-neutral-950 font-medium text-sm hover:bg-amber-300 disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {busy && <Loader2 size={15} className="animate-spin" />}
                {busy ? 'Connecting…' : 'Connect Account'}
              </button>
              <p className="text-xs text-neutral-600">
                First connection can take 1–2 minutes while MetaApi links your broker. Prices in paper mode still come
                from the free feed.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
