import type { PriceTick } from '@/lib/supabase';

export function PriceChart({ history }: { history: PriceTick[] }) {
  const prices = history.map((t) => Number(t.price));
  if (prices.length < 2) {
    return (
      <div className="rounded-2xl border border-neutral-800 bg-neutral-900 p-6 h-80 flex items-center justify-center text-neutral-500 text-sm">
        Gathering price data…
      </div>
    );
  }

  const w = 800;
  const h = 300;
  const pad = 8;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = max - min || 1;
  const points = prices.map((p, i) => {
    const x = pad + (i / (prices.length - 1)) * (w - pad * 2);
    const y = h - pad - ((p - min) / range) * (h - pad * 2);
    return [x, y] as const;
  });
  const line = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${line} L${points[points.length - 1][0].toFixed(1)},${h} L${points[0][0].toFixed(1)},${h} Z`;
  const up = prices[prices.length - 1] >= prices[0];
  const stroke = up ? '#34d399' : '#f87171';

  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-900 overflow-hidden">
      <div className="px-5 py-4 border-b border-neutral-800 flex items-center justify-between">
        <h2 className="font-medium">XAUUSD Price Chart</h2>
        <span className={`font-mono text-sm tabular-nums ${up ? 'text-emerald-400' : 'text-red-400'}`}>
          {up ? '▲' : '▼'} {((prices[prices.length - 1] - prices[0]) >= 0 ? '+' : '')}
          {(prices[prices.length - 1] - prices[0]).toFixed(2)}
        </span>
      </div>
      <div className="p-4">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-72" preserveAspectRatio="none">
          <defs>
            <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity="0.25" />
              <stop offset="100%" stopColor={stroke} stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1={0} x2={w} y1={h * f} y2={h * f} stroke="#262626" strokeWidth="1" />
          ))}
          <path d={area} fill="url(#chartFill)" />
          <path d={line} fill="none" stroke={stroke} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        <div className="flex justify-between text-xs text-neutral-500 font-mono mt-1 px-2">
          <span>{min.toFixed(2)}</span>
          <span>{max.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
}
