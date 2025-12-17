
import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { BACKEND_URL } from '../config';
import {
  Bar,
  Doughnut,
  Line,
} from 'react-chartjs-2';
import {
  Chart,
  ArcElement,
  BarElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Title,
  Filler,
} from 'chart.js';

Chart.register(ArcElement, BarElement, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Legend, Title, Filler);

type Granularity = 'day' | 'month' | 'year';

function todayPieces() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return { y, m, dd };
}

const formatINR = (n: number) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(n ?? 0));

export default function Analytics() {
  // ---- Scope Controls ----
  const { y, m, dd } = useMemo(todayPieces, []);
  const [granularity, setGranularity] = useState<Granularity>('month');
  const [period, setPeriod] = useState<string>(`${y}-${m}`);

  // ---- Data ----
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const load = async () => {
    try {
      setLoading(true);
      const r = await axios.get(`${BACKEND_URL}/api/analytics`, {
        params: { granularity, period },
      });
      setStats(r.data);
    } catch (err) {
      console.error('Analytics fetch failed:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [granularity, period]);

  useEffect(() => {
    const onPlanUpdated = () => load();
    const onFocus = () => load();
    const onVis = () => { if (document.visibilityState === 'visible') load(); };
    window.addEventListener('plan:updated', onPlanUpdated);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('plan:updated', onPlanUpdated);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // ---- Normalized breakdown ----
  const breakdown: Record<string, number> = useMemo(() => {
    if (!stats) return {};
    const raw = (stats.expense_breakdown ?? stats.by_category ?? {}) as Record<string, number>;
    const entries = Object.entries(raw).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0));
    return Object.fromEntries(entries);
  }, [stats]);

  const labels = Object.keys(breakdown);
  const values = Object.values(breakdown);

  const totals = {
    income: stats?.income ?? 0,
    expenses: stats?.expenses ?? values.reduce((acc, n) => acc + (n ?? 0), 0),
    savings: stats?.savings ?? 0,
    debts: stats?.debts ?? 0,
    investments: stats?.investments ?? 0,
    currency: stats?.currency ?? 'INR',
  };

  // ---- Chart Colors & Config ----
  const colors = [
    '#3b82f6', '#10b981', '#f59e0b', '#ef4444',
    '#6366f1', '#14b8a6', '#8b5cf6', '#22c55e',
    '#fb7185', '#f97316'
  ];

  const doughnutData = {
    labels,
    datasets: [{
      data: values,
      backgroundColor: colors,
      borderWidth: 0,
      hoverOffset: 4
    }],
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'right' as const, labels: { usePointStyle: true, font: { family: 'Inter' } } },
      title: { display: false },
    },
    cutout: '65%',
  };

  const overviewData = {
    labels: ['Income', 'Expenses', 'Savings', 'Debts', 'Investments'],
    datasets: [{
      label: 'Amount (₹)',
      data: [totals.income, totals.expenses, totals.savings, totals.debts, totals.investments],
      backgroundColor: ['#10b981', '#ef4444', '#3b82f6', '#f59e0b', '#8b5cf6'],
      borderRadius: 6,
    }],
  };

  const overviewOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      y: {
        beginAtZero: true,
        grid: { color: 'rgba(200, 200, 200, 0.1)' },
        ticks: { callback: (val: any) => '₹' + formatINR(val) }
      },
      x: {
        grid: { display: false }
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 card bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-100">
        <div>
          <h1 className="text-3xl font-bold mb-1 gradient-text">Financial Analytics</h1>
          <p className="text-muted text-sm">Deep dive into your spending and growth patterns</p>
        </div>

        <div className="flex flex-wrap gap-3 items-center bg-white/50 p-2 rounded-lg border border-white/60 shadow-sm">
          <select
            className="input py-1 px-3 text-sm h-9 bg-white"
            value={granularity}
            onChange={(e) => {
              const g = e.target.value as Granularity;
              setGranularity(g);
              if (g === 'day') setPeriod(`${y}-${m}-${dd}`);
              if (g === 'month') setPeriod(`${y}-${m}`);
              if (g === 'year') setPeriod(String(y));
            }}
          >
            <option value="day">Daily</option>
            <option value="month">Monthly</option>
            <option value="year">Yearly</option>
          </select>

          {granularity === 'day' && (
            <input
              className="input py-1 px-3 text-sm h-9 bg-white"
              type="date"
              value={/^\d{4}-\d{2}-\d{2}$/.test(period) ? period : `${y}-${m}-${dd}`}
              onChange={(e) => setPeriod(e.target.value)}
            />
          )}
          {granularity === 'month' && (
            <input
              className="input py-1 px-3 text-sm h-9 bg-white"
              type="month"
              value={/^\d{4}-\d{2}$/.test(period) ? period : `${y}-${m}`}
              onChange={(e) => setPeriod(e.target.value)}
            />
          )}
          {granularity === 'year' && (
            <input
              className="input py-1 px-3 text-sm h-9 w-24 bg-white"
              type="number"
              min={2000}
              max={2100}
              value={/^\d{4}$/.test(period) ? period : String(y)}
              onChange={(e) => setPeriod(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
              placeholder="YYYY"
            />
          )}

          <div className="text-xs text-muted font-medium w-16 text-right">
            {loading ? 'Adjusting...' : 'Updated'}
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Expense Breakdown Card */}
        <div className="card h-96 flex flex-col">
          <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
            <span className="p-1 bg-red-100 text-red-600 rounded">📊</span>
            Expense Distribution
          </h2>
          {!stats ? (
            <div className="flex-1 flex items-center justify-center text-muted">Loading data...</div>
          ) : labels.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-muted flex-col">
              <span className="text-4xl mb-2">💸</span>
              No expenses recorded
            </div>
          ) : (
            <div className="flex-1 relative">
              <Doughnut data={doughnutData} options={doughnutOptions} />
            </div>
          )}
        </div>

        {/* Overview Bar Chart */}
        <div className="card h-96 flex flex-col">
          <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
            <span className="p-1 bg-blue-100 text-blue-600 rounded">📈</span>
            Financial Overview
          </h2>
          {!stats ? (
            <div className="flex-1 flex items-center justify-center text-muted">Loading data...</div>
          ) : (
            <div className="flex-1 relative">
              <Bar data={overviewData} options={overviewOptions} />
            </div>
          )}
        </div>
      </div>

      {/* Detailed Breakdown Tables */}
      <div className="grid md:grid-cols-3 gap-6">
        {/* Summary Metrics */}
        <div className="card col-span-1">
          <h2 className="text-lg font-semibold mb-4">Quick Summary</h2>
          <div className="space-y-4">
            <div className="flex justify-between items-center p-3 rounded bg-green-50 border border-green-100">
              <span className="text-green-700 font-medium">Income</span>
              <span className="font-bold text-green-900">₹{formatINR(totals.income)}</span>
            </div>
            <div className="flex justify-between items-center p-3 rounded bg-red-50 border border-red-100">
              <span className="text-red-700 font-medium">Expenses</span>
              <span className="font-bold text-red-900">₹{formatINR(totals.expenses)}</span>
            </div>
            <div className="flex justify-between items-center p-3 rounded bg-blue-50 border border-blue-100">
              <span className="text-blue-700 font-medium">Savings</span>
              <span className="font-bold text-blue-900">₹{formatINR(totals.savings)}</span>
            </div>
            <div className="flex justify-between items-center p-3 rounded bg-purple-50 border border-purple-100">
              <span className="text-purple-700 font-medium">Investments</span>
              <span className="font-bold text-purple-900">₹{formatINR(totals.investments)}</span>
            </div>
          </div>
        </div>

        {/* Categories List */}
        <div className="card md:col-span-2">
          <h2 className="text-lg font-semibold mb-4">Expense Categories</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-600 uppercase text-xs">
                <tr>
                  <th className="py-3 px-4 rounded-l-lg">Category</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right rounded-r-lg">% Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {labels.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-4 text-center text-muted">No data available</td>
                  </tr>
                ) : (
                  labels.map((name, i) => {
                    const val = values[i] ?? 0;
                    const pct = totals.expenses > 0 ? ((val / totals.expenses) * 100).toFixed(1) : '0.0';
                    return (
                      <tr key={name} className="hover:bg-gray-50 transition-colors">
                        <td className="py-3 px-4 font-medium">{name}</td>
                        <td className="py-3 px-4 text-right">₹{formatINR(val)}</td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <span className="text-xs text-muted w-8">{pct}%</span>
                            <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div className="h-full bg-blue-500" style={{ width: `${pct}%` }}></div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
