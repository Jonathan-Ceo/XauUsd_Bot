import type { Trade } from '@/lib/supabase';

export function TradeHistory({ trades }: { trades: Trade[] }) {
  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-900 overflow-hidden">
      <div className="px-5 py-4 border-b border-neutral-800">
        <h2 className="font-medium">Trade History</h2>
      </div>
      {trades.length === 0 ? (
        <p className="px-5 py-8 text-sm text-neutral-500 text-center">
          Closed trades will appear here once the bot completes its first position.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-neutral-500 border-b border-neutral-800">
                <th className="text-left font-medium px-5 py-2.5">Opened</th>
                <th className="text-left font-medium px-3 py-2.5">Side</th>
                <th className="text-right font-medium px-3 py-2.5">Entry</th>
                <th className="text-right font-medium px-3 py-2.5">Exit</th>
                <th className="text-right font-medium px-3 py-2.5">Lots</th>
                <th className="text-left font-medium px-3 py-2.5">Closed</th>
                <th className="text-right font-medium px-5 py-2.5">P/L</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800">
              {trades.map((t) => (
                <tr key={t.id} className="hover:bg-neutral-800/40 transition-colors">
                  <td className="px-5 py-2.5 text-neutral-400 whitespace-nowrap">
                    {new Date(t.opened_at).toLocaleTimeString()}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`text-xs font-semibold uppercase ${
                        t.side === 'buy' ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {t.side}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{Number(t.entry_price).toFixed(2)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {t.exit_price ? Number(t.exit_price).toFixed(2) : '—'}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-neutral-400">
                    {Number(t.lots).toFixed(2)}
                  </td>
                  <td className="px-3 py-2.5 text-xs">
                    <span
                      className={`uppercase tracking-wide ${
                        t.close_reason === 'tp'
                          ? 'text-emerald-400'
                          : t.close_reason === 'sl'
                            ? 'text-red-400'
                            : 'text-neutral-400'
                      }`}
                    >
                      {t.close_reason === 'tp' ? 'Take profit' : t.close_reason === 'sl' ? 'Stop loss' : 'Manual'}
                    </span>
                  </td>
                  <td
                    className={`px-5 py-2.5 text-right font-mono font-semibold tabular-nums ${
                      Number(t.pnl) >= 0 ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {Number(t.pnl) >= 0 ? '+' : ''}${Number(t.pnl).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
