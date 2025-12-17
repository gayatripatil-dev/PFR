import { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { BACKEND_URL } from '../config';

type Mode = 'idle' | 'stream';
type Granularity = 'day' | 'month' | 'year';

type Stats = {
  income: number;
  expenses: number;
  savings: number;
  debts: number;
  investments: number;
  currency?: string;
  by_category?: Record<string, number>;
  expense_breakdown?: Record<string, number>;
};

function todayPieces() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return { y, m, dd };
}

// Keep the answer as a single clean paragraph, even if the model emits newlines or bullets
const normalizeToOneParagraph = (text: string) =>
  text
    .replace(/^[\s-]+/gm, '') // remove leading dashes/spaces per line
    .replace(/\r?\n+/g, ' ')  // collapse newlines
    .replace(/\s{2,}/g, ' ')  // collapse multiple spaces
    .trim();

const formatINR = (n: number) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(n ?? 0));

export default function Chat() {
  // ---- Query & Answer (ephemeral) ----
  const [query, setQuery] = useState('');
  const [answer, setAnswer] = useState('');

  // ---- Scope (ephemeral) ----
  const { y, m, dd } = useMemo(todayPieces, []);
  const [granularity, setGranularity] = useState<Granularity>('month');
  const [period, setPeriod] = useState<string>(`${y} -${m} `);

  // ---- Mode & Errors ----
  const [mode, setMode] = useState<Mode>('idle');
  const [err, setErr] = useState('');

  // ---- Summary for the selected scope ----
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const controllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);

  const lock = () => {
    if (inFlightRef.current) return false;
    inFlightRef.current = true;
    return true;
  };
  const unlock = () => {
    inFlightRef.current = false;
  };

  const abortAll = () => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setMode('idle');
    unlock();
  };

  useEffect(() => () => abortAll(), []);

  // ---- Load scoped analytics summary (for UI context; backend uses same summary internally) ----
  const loadSummary = async () => {
    try {
      setLoading(true);
      const r = await axios.get<Stats>(`${BACKEND_URL}/api/analytics`, {
        params: { granularity, period },
      });
      setStats(r.data);
    } catch (e) {
      console.error('Chat summary fetch failed:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSummary();
    // Abort any in-flight stream if scope changes
    abortAll();
  }, [granularity, period]);

  useEffect(() => {
    const onPlanUpdated = () => loadSummary();
    const onFocus = () => loadSummary();
    const onVis = () => {
      if (document.visibilityState === 'visible') loadSummary();
    };
    window.addEventListener('plan:updated', onPlanUpdated);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('plan:updated', onPlanUpdated);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // ---- Period input control ----
  const periodInput = (() => {
    if (granularity === 'day') {
      const defaultDay = `${y} -${m} -${dd} `;
      return (
        <input
          className="input"
          type="date"
          value={/^\d{4}-\d{2}-\d{2}$/.test(period) ? period : defaultDay}
          onChange={(e) => setPeriod(e.target.value)}
          aria-label="Select day"
        />
      );
    }
    if (granularity === 'month') {
      const defaultMonth = `${y} -${m} `;
      return (
        <input
          className="input"
          type="month"
          value={/^\d{4}-\d{2}$/.test(period) ? period : defaultMonth}
          onChange={(e) => setPeriod(e.target.value)}
          aria-label="Select month"
        />
      );
    }
    return (
      <input
        className="input"
        type="number"
        min={2000}
        max={2100}
        value={/^\d{4}$/.test(period) ? period : String(y)}
        onChange={(e) => setPeriod(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
        aria-label="Select year"
        placeholder="YYYY"
      />
    );
  })();

  // ---- Streaming only ----
  const streamAsk = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (!query.trim()) return;
    if (mode !== 'idle' || !lock()) return;

    setMode('stream');
    setErr('');
    setAnswer('');
    controllerRef.current?.abort();
    controllerRef.current = new AbortController();

    try {
      // Scope-aware: pass granularity and period to backend
      const params = new URLSearchParams({
        q: query,
        granularity,
        period,
      });
      const url = `${BACKEND_URL}/api/query/stream?${params.toString()}`;
      const res = await fetch(url, { signal: controllerRef.current.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText} `);
      if (!res.body) throw new Error('No stream body');

      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');

      let buffered = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        buffered += chunk;

        // Normalize to one paragraph as the stream arrives
        const normalized = normalizeToOneParagraph(buffered);
        setAnswer(normalized);
      }
    } catch (e: any) {
      if (e?.name === 'AbortError') setErr('Request canceled');
      else setErr(e?.message ?? 'Streaming failed');
    } finally {
      setMode('idle');
      unlock();
    }
  };

  return (
    <div className="grid md:grid-cols-2 gap-4 h-[calc(100vh-140px)]">
      {/* Left: input and controls */}
      <div className="card flex flex-col h-full">
        <h2 className="text-xl font-semibold mb-4">Ask AI</h2>

        <div className="flex-1 flex flex-col gap-4">
          <textarea
            className="input flex-1 resize-none p-4 text-base"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask about your budget, savings, or financial goals..."
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
                streamAsk();
              }
            }}
          />

          <div className="flex items-center gap-3">
            <button
              type="button"
              className="btn btn-primary w-full py-3 text-lg"
              onClick={streamAsk}
              disabled={mode !== 'idle' || !query.trim()}
            >
              {mode === 'stream' ? 'Analyzing...' : 'Ask AI'}
            </button>
            {mode !== 'idle' && (
              <button type="button" className="btn btn-secondary" onClick={abortAll}>
                Stop
              </button>
            )}
          </div>

          {err && <div className="text-red-500 text-sm text-center">{err}</div>}
        </div>
      </div>

      {/* Right: Answer */}
      <div className="card h-full flex flex-col">
        <h2 className="text-xl font-semibold mb-4">AI Insight</h2>
        <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
          {mode === 'idle' && !answer ? (
            <div className="h-full flex flex-col items-center justify-center text-muted text-center p-8 opacity-60">
              <span className="text-4xl mb-4">🤖</span>
              <p>I can analyze your monthly budget and provide personalized advice.</p>
              <p className="text-sm mt-2">Try asking: "How can I save more this month?"</p>
            </div>
          ) : (
            <div className="prose dark:prose-invert max-w-none">
              <p className="whitespace-pre-line text-lg leading-relaxed">
                {answer || 'Generating response...'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

