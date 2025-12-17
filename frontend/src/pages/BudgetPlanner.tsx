import { useMemo, useState } from 'react';
import axios from 'axios';
import { BACKEND_URL } from '../config';

type Granularity = 'day' | 'month' | 'year';

function todayPieces() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return { y, m, dd };
}

export default function BudgetPlanner() {
  // ---- Scope (Day / Month / Year) ----
  const { y, m, dd } = useMemo(todayPieces, []);
  const [granularity, setGranularity] = useState<Granularity>('month');
  const [period, setPeriod] = useState<string>(`${y}-${m}`);

  // ---- Financials ----
  const [income, setIncome] = useState(150000);
  const [items, setItems] = useState<any[]>([
    { category: 'expense', subcategory: 'housing', amount: 45000 },
    { category: 'expense', subcategory: 'food', amount: 22000 },
  ]);
  const [savings, setSavings] = useState(0);
  const [debts, setDebts] = useState(30000);
  const [investments, setInvestments] = useState(50000);
  const [result, setResult] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false); // true when user made local edits not yet saved

  const scope = { granularity, period };

  // Load saved plan for the current scope from backend
  const loadPlan = async () => {
    if (isDirty) {
      console.debug('loadPlan: skipping because of unsaved local changes (isDirty=true)');
      return;
    }
    try {
      const r = await axios.get(`${BACKEND_URL}/api/plan`, {
        params: { granularity, period },
      });
      const data = r.data || {};
      setIncome(data.income ?? 0);
      setItems(
        Array.isArray(data.expenses)
          ? data.expenses.map((e: any) => ({ category: 'expense', subcategory: e.subcategory, amount: e.amount }))
          : []
      );
      setSavings(data.savings ?? 0);
      setDebts(data.debts ?? 0);
      setInvestments(data.investments ?? 0);
      setIsDirty(false); // freshly loaded plan is in sync
      // Keep previously-run analysis result visible; do not clear `result` here
    } catch (err) {
      // silently ignore if no plan exists or fetch fails
      console.warn('Load plan failed:', err);
    }
  };

  // Reload plan when scope changes or when other components broadcast updates
  useMemo(() => loadPlan(), [granularity, period]);
  // Also listen for global plan updates
  useMemo(() => {
    const handler = () => loadPlan();
    window.addEventListener('plan:updated', handler);
    return () => window.removeEventListener('plan:updated', handler);
  }, []);

  const payload = {
    income,
    expenses: items,
    savings,
    debts,
    investments,
    currency: 'INR',
    scope,
  };

  const analyze = async () => {
    try {
      const r = await axios.post(`${BACKEND_URL}/api/analyze`, {
        income,
        expenses: items,
        savings,
        debts,
        investments,
        currency: 'INR',
      });
      setResult(r.data);
      // Auto-save this plan for the scope so Dashboard sees it immediately
      await savePlan(false);
    } catch (err) {
      console.error('Analyze failed:', err);
      alert('Analyze failed. Please try again.');
    }
  };

  const savePlan = async (toast = true) => {
    // Validate period formats
    if (
      (granularity === 'day' && !/^\d{4}-\d{2}-\d{2}$/.test(period)) ||
      (granularity === 'month' && !/^\d{4}-\d{2}$/.test(period)) ||
      (granularity === 'year' && !/^\d{4}$/.test(period))
    ) {
      alert('Please select a valid period.');
      return;
    }

    try {
      setIsSaving(true);
      await axios.post(`${BACKEND_URL}/api/plan`, payload);
      window.dispatchEvent(new CustomEvent('plan:updated', { detail: scope }));
      setIsDirty(false); // saved, so no local unsaved edits remain
      if (toast) alert('Plan saved for the selected period!');
    } catch (err) {
      console.error('Save plan failed:', err);
      alert('Save plan failed. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  // Mark dirty when user modifies any field locally
  const markDirty = () => setIsDirty(true);

  return (
    <div className="grid md:grid-cols-2 gap-4">
      {/* Left: Planner form */}
      <div className="card space-y-3">
        <h2 className="text-xl font-semibold">Budget Planner</h2>

        {/* Scope selector */}
        <div className="flex flex-wrap gap-4 items-center mb-2">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium">Period Type:</label>
            <select
              className="input py-1 px-3 text-sm h-9"
              value={granularity}
              onChange={(e) => {
                const g = e.target.value as Granularity;
                setGranularity(g);
                if (g === 'day') setPeriod(`${y}-${m}-${dd}`);
                if (g === 'month') setPeriod(`${y}-${m}`);
                if (g === 'year') setPeriod(String(y));
              }}
            >
              <option value="day">📅 Daily</option>
              <option value="month">📆 Monthly</option>
              <option value="year">🗓️ Yearly</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium">Select Period:</label>
            {granularity === 'day' && (
              <input
                className="input py-1 px-3 text-sm h-9"
                type="date"
                value={/^\d{4}-\d{2}-\d{2}$/.test(period) ? period : `${y}-${m}-${dd}`}
                onChange={(e) => setPeriod(e.target.value)}
              />
            )}
            {granularity === 'month' && (
              <input
                className="input py-1 px-3 text-sm h-9"
                type="month"
                value={/^\d{4}-\d{2}$/.test(period) ? period : `${y}-${m}`}
                onChange={(e) => setPeriod(e.target.value)}
              />
            )}
            {granularity === 'year' && (
              <input
                className="input py-1 px-3 text-sm h-9 w-24"
                type="number"
                min={2000}
                max={2100}
                value={/^\d{4}$/.test(period) ? period : String(y)}
                onChange={(e) => setPeriod(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                placeholder="YYYY"
              />
            )}
          </div>
        </div>

        {/* Income */}
        <div>
          <label className="block text-sm font-medium mb-1">Monthly Income</label>
          <input
            className="input w-full"
            type="number"
            value={income}
            onChange={(e) => setIncome(Number(e.target.value))}
            placeholder="e.g. 150000"
          />
        </div>

        {/* Expenses */}
        <div>
          <h3 className="font-medium mb-2">Expenses</h3>
          {items.map((it, idx) => (
            <div key={idx} className="grid grid-cols-3 gap-2 mb-2">
              <input
                className="input"
                value={it.subcategory}
                onChange={(e) => {
                  const n = [...items];
                  n[idx] = { ...n[idx], subcategory: e.target.value };
                  setItems(n);
                  markDirty();
                }}
                placeholder="subcategory (e.g. housing)"
              />
              <input
                className="input"
                type="number"
                value={it.amount}
                onChange={(e) => {
                  const n = [...items];
                  n[idx] = { ...n[idx], amount: Number(e.target.value) };
                  setItems(n);
                  markDirty();
                }}
                placeholder="amount"
              />
              <button
                className="btn btn-secondary text-red-600 hover:bg-red-50"
                onClick={() => {
                  const n = [...items];
                  n.splice(idx, 1);
                  setItems(n);
                  markDirty();
                }}
              >
                Remove
              </button>
            </div>
          ))}
          <button
            className="btn btn-primary w-full mt-2"
            onClick={() => {
              setItems([...items, { category: 'expense', subcategory: 'other', amount: 0 }]);
              markDirty();
            }}
          >
            + Add Expense Category
          </button>
        </div>

        {/* Savings / Debts / Investments */}
        <div className="grid md:grid-cols-3 grid-cols-1 gap-2">
          <div>
            <label className="block text-sm font-medium mb-1">Savings</label>
            <input
              className="input w-full"
              type="number"
              value={savings}
              onChange={(e) => {
                setSavings(Number(e.target.value));
                markDirty();
              }}
              placeholder="e.g. 15000"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Debts</label>
            <input
              className="input w-full"
              type="number"
              value={debts}
              onChange={(e) => {
                setDebts(Number(e.target.value));
                markDirty();
              }}
              placeholder="e.g. 30000"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Investments</label>
            <input
              className="input w-full"
              type="number"
              value={investments}
              onChange={(e) => {
                setInvestments(Number(e.target.value));
                markDirty();
              }}
              placeholder="e.g. 50000"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={analyze}>
            Analyze
          </button>
          <button className="btn btn-primary" onClick={() => savePlan()} disabled={isSaving}>
            {isSaving ? 'Saving…' : 'Save Plan'}
          </button>
        </div>
      </div>

      {/* Right: Analysis Result */}
      <div className="card">
        <h2 className="text-xl font-semibold">Result</h2>
        {result ? (
          <div>
            <div>
              Risk Score: <b>{result.risk_score}</b>
            </div>

            <div className="mt-2">
              <div className="font-medium">Alerts</div>
              <ul className="list-disc ml-5">
                {result.alerts.map((a: string, i: number) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>

            <div className="mt-2">
              <div className="font-medium">Goals</div>
              <ul className="list-disc ml-5">
                {result.goals.map((g: any, i: number) => (
                  <li key={i}>
                    <b>{g.title}</b> ({g.horizon}) – target ₹{g.target_amount} – {g.description}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-2">
              <div className="font-medium">Actions</div>
              <ul className="list-disc ml-5">
                {result.actions.map((a: any, i: number) => (
                  <li key={i}>
                    <b>{a.title}</b>: {a.description}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <div>Run analysis to see results.</div>
        )}
      </div>
    </div>
  );
}
