import { Wallet, DollarSign, PieChart, CheckCircle2, Activity } from 'lucide-react';

interface Props {
  equity: number;
  balance: number;
  floatingPnl: number;
  realized: number;
  openCount: number;
  closedCount: number;
}

function fmt(n: number) {
  return `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function StatCards({ equity, balance, floatingPnl, realized, openCount, closedCount }: Props) {
  const cards = [
    { label: 'Equity', value: fmt(equity), icon: Wallet, color: 'text-amber-300' },
    {
      label: 'Floating P/L',
      value: fmt(floatingPnl),
      icon: Activity,
      color: floatingPnl >= 0 ? 'text-emerald-400' : 'text-red-400',
    },
    {
      label: 'Realized P/L',
      value: fmt(realized),
      icon: DollarSign,
      color: realized >= 0 ? 'text-emerald-400' : 'text-red-400',
    },
    { label: 'Balance', value: fmt(balance), icon: PieChart, color: 'text-neutral-100' },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map(({ label, value, icon: Icon, color }) => (
        <div key={label} className="rounded-2xl border border-neutral-800 bg-neutral-900 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-neutral-400">{label}</span>
            <Icon size={15} className="text-neutral-500" />
          </div>
          <div className={`mt-2 font-mono text-xl font-semibold tabular-nums ${color}`}>{value}</div>
        </div>
      ))}
      <div className="col-span-2 lg:col-span-4 flex items-center gap-6 text-xs text-neutral-400 px-1">
        <span className="flex items-center gap-1.5">
          <Activity size={13} className="text-amber-300" /> {openCount} open position{openCount === 1 ? '' : 's'}
        </span>
        <span className="flex items-center gap-1.5">
          <CheckCircle2 size={13} className="text-emerald-400" /> {closedCount} closed trade{closedCount === 1 ? '' : 's'}
        </span>
      </div>
    </div>
  );
}
