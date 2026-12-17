import { useEffect, useRef, useState } from 'react';
import type { PriceTick } from './supabase';
import type { Mt5Connection } from '@/components/ConnectModal';

const POLL_MS = 5000;

interface PricePayload {
  source: 'mt5' | 'free' | 'unavailable';
  symbol?: string;
  price: number | null;
  bid?: number | null;
  ask?: number | null;
  message?: string;
  error?: string;
}

export interface PriceState {
  price: number;
  history: PriceTick[];
  source: 'mt5' | 'free' | 'loading';
  notice: string | null;
  error: string | null;
}

export function usePriceFeed(connection: Mt5Connection | null): PriceState {
  const [price, setPrice] = useState(0);
  const [history, setHistory] = useState<PriceTick[]>([]);
  const [source, setSource] = useState<'mt5' | 'free' | 'loading'>('loading');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const token = connection?.metaapi_token ?? null;
  const accountId = connection?.account_id ?? null;
  const symbol = connection?.symbol ?? 'XAUUSD';
  const latestPrice = useRef(0);
  latestPrice.current = price;

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;

    const poll = async () => {
      try {
        const params = new URLSearchParams({ symbol });
        if (accountId && token) {
          params.set('accountId', accountId);
          params.set('token', token);
        }
        const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/mt5-price?${params}`);
        if (!res.ok) {
          if (!cancelled) setError('Price feed is temporarily unavailable — retrying.');
          return;
        }
        const data: PricePayload = await res.json();
        if (cancelled) return;
        if (data.error === 'mt5_auth') {
          setError('Your MetaApi token was rejected. Reconnect your account.');
          return;
        }
        if (data.source === 'unavailable') {
          setNotice(data.message ?? 'Broker symbol not matched — using free feed for the chart.');
          setError(null);
        } else if (data.source === 'mt5') {
          setNotice(null);
          setError(null);
        }
        const next = data.price;
        if (typeof next !== 'number' || !isFinite(next)) return;
        setError(null);
        setSource(data.source === 'mt5' ? 'mt5' : 'free');
        setPrice((prev) => (prev === 0 ? next : prev * 0.5 + next * 0.5));
        const tick: PriceTick = { id: Date.now(), price: next, recorded_at: new Date().toISOString() };
        setHistory((h) => [...h.slice(-179), tick]);
      } catch {
        if (!cancelled) setError('Network hiccup — retrying.');
      }
    };

    poll();
    timer = window.setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [token, accountId, symbol]);

  return { price, history, source, notice, error };
}
