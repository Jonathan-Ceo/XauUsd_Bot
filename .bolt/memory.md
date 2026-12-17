# Project memory

## Product intent & audience

- XAUUSD (gold) trading bot dashboard. Evolving from pure paper-trading simulation: code includes MT5 connection and real-time gold price feed, but end-to-end feed verification is blocked (Supabase URL unavailable in the environment).
- Audience: retail traders testing strategies safely; not a broker integration API.
- Core loop: price feed → strategy engine → automated trades with TP/SL → persistent history and performance stats.
- Access model: one-time-use Premium license key ($699 subscription) that must be activated before the app unlocks; activation doubles as user verification (no separate login). A single key has been generated and delivered to the user in chat — never store the key value in memory or code; it must be kept in secure storage only.

## Brand personality & voice

- Professional trading-terminal feel; precise, technical, trustworthy tone.
- Concise finance-oriented copy (equity, floating P/L, realized P/L).

## Visual design & UX direction

- App opens on a license activation gate (lock screen) until a valid key is entered; on activation success, dashboard shows.
- Dashboard layout (top → down): activation-state banner, live-trading warning strip, header with global Start/Stop bot control (top-right), stat cards row, price chart, open positions, trade history table, settings panel.
- Banner reflects real server-verified activation state ("Activated · Paid"), not hardcoded text; includes license details view and "Deactivate on this device" (signs device out; key stays consumed server-side).
- Icons via lucide-react; Tailwind for styling.
- Chart updates on a tick interval (~every couple seconds).
- Start/Stop must apply immediately, not only on settings-form submit.

## Decisions, constraints & rationale

- Stack: Vite + React, Tailwind, lucide-react, `@/` path alias (per `.bolt/prompt` instructions).
- Supabase-backed persistence; tables include trade history, bot settings, price snapshots (snapshots cleaned via a DB function to prevent unbounded growth), and license keys with atomic single-use claiming so a key can never be activated twice, even concurrently.
- Frontend re-verifies the key against the database on each load; activation persisted per device; deactivate is device-local only.
- Two tunable strategies: EMA Crossover (trend-following) and RSI Reversal (overbought/oversold).
- Risk management: position sizing from risk % per trade, fixed SL/TP, max open trades limit.
- Bot boots in paused state; user explicitly starts it.
- Account model: live balance, equity, floating P/L, realized P/L.
- Replaced earlier hardcoded pricing banner / crossed-out-price marketing with the license gate system; additional keys can be generated on request in the same format.

## Open questions & assumptions

- MT5 connection and real-time gold price feed exist in code but are unverified; confirm in preview that the chart shows a live price.
- Only one license key exists so far; whether the user needs key-generation tooling (admin panel, refund replacements) is unresolved.
- License storage on the client must remain secure; exact per-device persistence mechanism (localStorage vs server session) may need hardening.
- Strategy parameters and default risk settings were chosen ad hoc; user tuning preferences unknown.
- Potential future: more strategies, backtesting, alerts/notifications — not requested yet.