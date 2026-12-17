export function ema(values: number[], period: number): number[] {
  const out: number[] = [];
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

export function emaAt(values: number[], period: number): number | null {
  const e = ema(values, period);
  return e.length ? e[e.length - 1] : null;
}

export function rsi(values: number[], period: number): number | null {
  if (values.length < period + 1) return null;
  let gain = 0;
  let loss = 0;
  for (let i = values.length - period; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) gain += diff;
    else loss -= diff;
  }
  if (loss === 0) return 100;
  const rs = gain / loss;
  return 100 - 100 / (1 + rs);
}

export interface Signal {
  action: 'buy' | 'sell';
  reason: string;
}

export function checkSignal(
  prices: number[],
  strategy: 'ema_cross' | 'rsi_reversal',
  s: {
    ema_fast: number;
    ema_slow: number;
    rsi_period: number;
    rsi_overbought: number;
    rsi_oversold: number;
  }
): Signal | null {
  if (strategy === 'ema_cross') {
    if (prices.length < s.ema_slow + 2) return null;
    const prev = prices.slice(0, -1);
    const fastPrev = emaAt(prev, s.ema_fast);
    const slowPrev = emaAt(prev, s.ema_slow);
    const fastNow = emaAt(prices, s.ema_fast);
    const slowNow = emaAt(prices, s.ema_slow);
    if (fastPrev == null || slowPrev == null || fastNow == null || slowNow == null) return null;
    if (fastPrev <= slowPrev && fastNow > slowNow) {
      return { action: 'buy', reason: `EMA${s.ema_fast} crossed above EMA${s.ema_slow}` };
    }
    if (fastPrev >= slowPrev && fastNow < slowNow) {
      return { action: 'sell', reason: `EMA${s.ema_fast} crossed below EMA${s.ema_slow}` };
    }
    return null;
  }

  const value = rsi(prices, s.rsi_period);
  if (value == null) return null;
  const prevValue = rsi(prices.slice(0, -1), s.rsi_period);
  if (prevValue == null) return null;
  if (prevValue >= s.rsi_oversold && value < s.rsi_oversold) {
    return { action: 'buy', reason: `RSI dropped to ${value.toFixed(1)} (oversold)` };
  }
  if (prevValue <= s.rsi_overbought && value > s.rsi_overbought) {
    return { action: 'sell', reason: `RSI rose to ${value.toFixed(1)} (overbought)` };
  }
  return null;
}
