import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { BotSettings } from '@/lib/supabase';
import { usePriceFeed } from '@/lib/usePriceFeed';
import { useBot } from '@/lib/useBot';
import type { Mt5Connection } from '@/components/ConnectModal';
import { ConnectModal } from '@/components/ConnectModal';
import { PriceChart } from '@/components/PriceChart';
import { StatCards } from '@/components/StatCards';
import { OpenPositions } from '@/components/OpenPositions';
import { TradeHistory } from '@/components/TradeHistory';
import { SettingsPanel } from '@/components/SettingsPanel';
import { Activity, Radio, Wifi, WifiOff, AlertTriangle } from 'lucide-react';
import { PremiumBanner } from '@/components/PremiumBanner';
import { LicenseGate, getStoredLicense } from '@/components/LicenseGate';

export default function App() {
  const [license, setLicense] = useState<string | null>(() => getStoredLicense());
  const [settings, setSettings] = useState<BotSettings | null>(null);
  const [connection, setConnection] = useState<Mt5Connection | null>(null);
  const [showConnect, setShowConnect] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [{ data: s, error: sErr }, { data: c }] = await Promise.all([
        supabase.from('bot_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('mt5_connection').select('*').eq('id', 1).maybeSingle(),
      ]);
      if (sErr || !s) setLoadError('Could not load bot settings from the database.');
      else setSettings(s as BotSettings);
      if (c) setConnection(c as Mt5Connection);
    })();
  }, []);

  const feed = usePriceFeed(connection);
  const bot = useBot(
    settings ?? ({} as BotSettings),
    !!settings,
    feed.price,
    feed.history.map((t) => Number(t.price)),
    connection
  );

  if (!license) {
    return <LicenseGate onActivated={(key) => setLicense(key)} />;
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-neutral-950 text-neutral-200 flex items-center justify-center p-6">
        <div className="max-w-md text-center">
          <p className="text-red-400 font-medium">Something went wrong loading the bot.</p>
          <p className="text-neutral-400 text-sm mt-2">{loadError}</p>
        </div>
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <div className="flex items-center gap-3 text-neutral-400">
          <Activity className="animate-pulse" size={20} />
          <span>Loading trading desk…</span>
        </div>
      </div>
    );
  }

  const isLive = connection?.mode === 'live' && !!connection.account_id;

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200">
      <PremiumBanner licenseKey={license} onDeactivate={() => setLicense(null)} />
      {isLive && (
        <div className="bg-red-500/90 text-white text-center text-xs font-medium py-1.5">
          LIVE TRADING MODE — the bot places real orders on your MT5 account.
        </div>
      )}
      <header className="border-b border-neutral-800 bg-neutral-900/70 backdrop-blur sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center gap-4 justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/logo.svg"
              alt="Gold Trading Bot"
              className="w-10 h-10 rounded-xl shadow-lg shadow-amber-500/20"
            />
            <div>
              <h1 className="font-semibold text-lg leading-tight">Gold Trading Bot</h1>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-neutral-400">
                  {isLive ? 'XAUUSD · Live MT5' : connection?.account_id ? 'XAUUSD · MT5 connected (paper)' : 'XAUUSD · Real-time feed'}
                </span>
                {feed.source === 'mt5' ? (
                  <span className="flex items-center gap-1 text-emerald-400">
                    <Wifi size={11} /> broker
                  </span>
                ) : feed.source === 'free' ? (
                  <span className="flex items-center gap-1 text-sky-400">
                    <Radio size={11} /> market feed
                  </span>
                ) : null}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-xs text-neutral-400">Live Price</div>
              <div className="font-mono text-xl font-semibold text-amber-300 tabular-nums">
                {feed.price ? `$${feed.price.toFixed(2)}` : '…'}
              </div>
            </div>
            <button
              onClick={() => setShowConnect(true)}
              className={`px-4 py-2.5 rounded-lg font-medium text-sm transition-all border ${
                connection?.account_id
                  ? 'border-neutral-700 text-neutral-300 hover:bg-neutral-800'
                  : 'bg-sky-500 hover:bg-sky-400 text-white border-transparent shadow-lg shadow-sky-500/20'
              }`}
            >
              {connection?.account_id ? 'MT5 Account' : 'Connect MT5'}
            </button>
            <button
              onClick={async () => {
                const next = !settings.trading_enabled;
                setSettings({ ...settings, trading_enabled: next });
                await supabase.from('bot_settings').update({ trading_enabled: next }).eq('id', 1);
              }}
              className={`px-5 py-2.5 rounded-lg font-medium text-sm transition-all ${
                settings.trading_enabled
                  ? 'bg-red-500/90 hover:bg-red-500 text-white shadow-lg shadow-red-500/20'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-neutral-950 shadow-lg shadow-emerald-500/20'
              }`}
            >
              {settings.trading_enabled ? 'Stop Bot' : 'Start Bot'}
            </button>
          </div>
        </div>
        {(bot.lastSignal || feed.error || feed.notice) && (
          <div className="bg-neutral-900 border-t border-neutral-800 px-4 sm:px-6 py-1.5">
            <p className="max-w-7xl mx-auto text-xs flex items-center gap-2 truncate">
              {feed.error ? (
                <>
                  <AlertTriangle size={12} className="text-red-400 shrink-0" />
                  <span className="text-red-400">{feed.error}</span>
                </>
              ) : feed.notice ? (
                <>
                  <AlertTriangle size={12} className="text-amber-400 shrink-0" />
                  <span className="text-amber-300/90">{feed.notice}</span>
                </>
              ) : (
                <>
                  <WifiOff size={12} className="text-neutral-500 shrink-0" />
                  <span className="text-neutral-400">
                    <span className="text-amber-300 font-medium">Last event:</span> {bot.lastSignal}
                  </span>
                </>
              )}
            </p>
          </div>
        )}
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {isLive ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-neutral-800 bg-neutral-900 p-4 col-span-2 lg:col-span-4 flex flex-wrap items-center gap-6">
              <div>
                <div className="text-xs text-neutral-400">Broker Balance</div>
                <div className="font-mono text-xl font-semibold text-amber-300 tabular-nums mt-1">
                  {connection.broker ? `$${Number(connection.broker).toFixed(2)}` : '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-neutral-400">Broker Equity</div>
                <div className="font-mono text-xl font-semibold tabular-nums mt-1">{connection.equity ?? '—'}</div>
              </div>
              <div>
                <div className="text-xs text-neutral-400">Account</div>
                <div className="text-sm mt-1.5">{connection.login} · {connection.server}</div>
              </div>
              <div className="flex-1" />
              <button
                onClick={() => setShowConnect(true)}
                className="text-xs text-neutral-400 underline underline-offset-2 hover:text-neutral-200"
              >
                Manage connection
              </button>
            </div>
          </div>
        ) : null}

        {connection?.account_id && !isLive ? (
          <div className="rounded-2xl border border-neutral-800 bg-neutral-900 p-4 text-xs text-neutral-400 flex items-center justify-between">
            <span>
              MT5 account connected but running in paper mode — the bot tracks trades locally without sending real
              orders.
            </span>
            <button onClick={() => setShowConnect(true)} className="text-amber-300 underline underline-offset-2 shrink-0 ml-4">
              Switch to live
            </button>
          </div>
        ) : null}

        <StatCards
          equity={bot.equity}
          balance={bot.balance}
          floatingPnl={bot.floatingPnl}
          realized={bot.realized}
          openCount={bot.openTrades.length}
          closedCount={bot.closedTrades.length}
        />

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 space-y-6">
            <PriceChart history={feed.history} />
            <OpenPositions trades={bot.openTrades} price={feed.price} onClose={bot.closeTrade} />
          </div>
          <SettingsPanel settings={settings} onChange={setSettings} onReset={bot.resetDemo} />
        </div>

        <TradeHistory trades={bot.closedTrades} />
      </main>

      {showConnect && (
        <ConnectModal
          connection={connection}
          onClose={() => setShowConnect(false)}
          onSaved={(c) => setConnection(c)}
        />
      )}
    </div>
  );
}
