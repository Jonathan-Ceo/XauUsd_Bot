import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { BotSettings } from '@/lib/supabase';
import { Save, Check, RotateCcw } from 'lucide-react';

interface Props {
  settings: BotSettings;
  onChange: (s: BotSettings) => void;
  onReset: () => Promise<void>;
}

export function SettingsPanel({ settings, onChange, onReset }: Props) {
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [form, setForm] = useState(settings);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const update = (patch: Partial<BotSettings>) => {
    setForm((f) => ({ ...f, ...patch }));
    onChange({ ...settings, ...patch });
    setSaved(false);
  };

  const save = async () => {
    setSaving(true);
    const { error } = await supabase
      .from('bot_settings')
      .update({
        starting_balance: Number(form.starting_balance),
        risk_percent: Number(form.risk_percent),
        sl_pips: Number(form.sl_pips),
        tp_pips: Number(form.tp_pips),
        strategy: form.strategy,
        ema_fast: Number(form.ema_fast),
        ema_slow: Number(form.ema_slow),
        rsi_period: Number(form.rsi_period),
        rsi_overbought: Number(form.rsi_overbought),
        rsi_oversold: Number(form.rsi_oversold),
        trading_enabled: form.trading_enabled,
        max_open_trades: Number(form.max_open_trades),
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);
    setSaving(false);
    if (!error) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    }
  };

  const numberField = (
    label: string,
    key: keyof BotSettings,
    step = 1,
    suffix?: string
  ) => (
    <label className="block">
      <span className="text-xs text-neutral-400">
        {label} {suffix && <span className="text-neutral-600">{suffix}</span>}
      </span>
      <input
        type="number"
        step={step}
        value={String(form[key])}
        onChange={(e) => update({ [key]: Number(e.target.value) } as Partial<BotSettings>)}
        className="mt-1 w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm font-mono tabular-nums focus:outline-none focus:border-amber-500/60 transition-colors"
      />
    </label>
  );

  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-900 overflow-hidden h-fit">
      <div className="px-5 py-4 border-b border-neutral-800 flex items-center justify-between">
        <h2 className="font-medium">Strategy Settings</h2>
        <span className="text-xs text-neutral-500">
          {form.strategy === 'ema_cross' ? 'EMA Cross' : form.strategy === 'scaling' ? 'Scaling' : 'RSI Reversal'}
        </span>
      </div>
      <div className="p-5 space-y-4">
        <label className="block">
          <span className="text-xs text-neutral-400">Strategy</span>
          <select
            value={form.strategy}
            onChange={(e) => update({ strategy: e.target.value as BotSettings['strategy'] })}
            className="mt-1 w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm focus:outline-none focus:border-amber-500/60 transition-colors"
          >
            <option value="ema_cross">EMA Crossover</option>
            <option value="rsi_reversal">RSI Reversal</option>
            <option value="scaling">Scaling</option>
          </select>
        </label>

        <div className="grid grid-cols-2 gap-3">
          {form.strategy === 'ema_cross' ? (
            <>
              {numberField('Fast EMA', 'ema_fast')}
              {numberField('Slow EMA', 'ema_slow')}
            </>
          ) : form.strategy === 'scaling' ? (
            <>
              {numberField('Fast EMA', 'ema_fast')}
              {numberField('Slow EMA', 'ema_slow')}
              {numberField('Scale step', 'scale_step_pips', 5, 'pips between adds')}
            </>
          ) : (
            <>
              {numberField('RSI Period', 'rsi_period')}
              {numberField('Oversold', 'rsi_oversold', 1, '(buy below)')}
              {numberField('Overbought', 'rsi_overbought', 1, '(sell above)')}
            </>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          {numberField('Stop Loss', 'sl_pips', 1, 'pips')}
          {numberField('Take Profit', 'tp_pips', 1, 'pips')}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {numberField('Risk / trade', 'risk_percent', 0.1, '%')}
          {numberField('Max open', 'max_open_trades')}
        </div>
        {numberField('Starting balance', 'starting_balance', 100, '
          disabled={saving}
          className={`w-full py-2.5 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${
            saved
              ? 'bg-emerald-500/15 text-emerald-400'
              : 'bg-amber-400 text-neutral-950 hover:bg-amber-300 disabled:opacity-50'
          }`}
        >
          {saved ? (
            <>
              <Check size={16} /> Saved
            </>
          ) : (
            <>
              <Save size={16} /> {saving ? 'Saving…' : 'Save Settings'}
            </>
          )}
        </button>
        <p className="text-xs text-neutral-600 leading-relaxed">
          Paper trading only — prices are simulated. No real money is involved. Settings apply to new trades; open
          positions keep their original levels.
        </p>
      </div>
    </div>
  );
}
)}

        <button
          onClick={async () => {
            if (!confirm('Reset the demo account? All trade history will be deleted and the balance restored to the starting value.')) return;
            setResetting(true);
            await onReset();
            setResetting(false);
          }}
          disabled={resetting}
          className="w-full py-2.5 rounded-lg text-sm font-medium border border-red-500/40 text-red-400 hover:bg-red-500/10 disabled:opacity-50 flex items-center justify-center gap-2"
        >
          <RotateCcw size={15} /> {resetting ? 'Resetting…' : 'Reset Demo Account'}
        </button>

        <button
          onClick={save}
          disabled={saving}
          className={`w-full py-2.5 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${
            saved
              ? 'bg-emerald-500/15 text-emerald-400'
              : 'bg-amber-400 text-neutral-950 hover:bg-amber-300 disabled:opacity-50'
          }`}
        >
          {saved ? (
            <>
              <Check size={16} /> Saved
            </>
          ) : (
            <>
              <Save size={16} /> {saving ? 'Saving…' : 'Save Settings'}
            </>
          )}
        </button>
        <p className="text-xs text-neutral-600 leading-relaxed">
          Paper trading only — prices are simulated. No real money is involved. Settings apply to new trades; open
          positions keep their original levels.
        </p>
      </div>
    </div>
  );
}
