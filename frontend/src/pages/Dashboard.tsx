
import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { BACKEND_URL } from '../config';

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

const formatINR = (n: number) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(n ?? 0));

export default function Dashboard() {
  const { y, m, dd } = useMemo(todayPieces, []);
  const [granularity, setGranularity] = useState<Granularity>('month');
  const [period, setPeriod] = useState<string>(`${y}-${m}`);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const load = async () => {
    try {
      setLoading(true);
      const r = await axios.get<Stats>(`${BACKEND_URL}/api/analytics`, {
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
    const onVisibility = () => {
      if (document.visibilityState === 'visible') load();
    };
    window.addEventListener('plan:updated', onPlanUpdated);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('plan:updated', onPlanUpdated);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Period input control
  const periodInput = (() => {
    if (granularity === 'day') {
      const defaultDay = `${y}-${m}-${dd}`;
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
      const defaultMonth = `${y}-${m}`;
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

  // Derive insights
  const insights = useMemo(() => {
    const income = stats?.income ?? 0;
    const expenses = stats?.expenses ?? 0;
    const savings = stats?.savings ?? 0;
    const debts = stats?.debts ?? 0;
    const investments = stats?.investments ?? 0;
    const byCat = (stats?.by_category ?? stats?.expense_breakdown ?? {}) as Record<string, number>;

    const alerts: string[] = [];
    const suggestions: { title: string; description: string; icon: string }[] = [];

    const savingsRate = income > 0 ? savings / income : 0;
    const dti = income > 0 ? debts / income : 0;
    const efMonths = expenses > 0 ? savings / expenses : 0;
    const netCashflow = income - expenses;

    if (income <= 0) alerts.push('💡 Set your income to get personalized insights');
    if (expenses > income) alerts.push('⚠️ Expenses exceed income — review your budget');
    if (savingsRate < 0.2 && income > 0) alerts.push(`📊 Savings rate is ${(savingsRate * 100).toFixed(0)}% — aim for 20%+`);
    if (dti > 0.4) alerts.push(`💳 High debt ratio (${(dti * 100).toFixed(0)}%) — target ≤40%`);
    if (efMonths < 3 && expenses > 0) alerts.push('🛡️ Build 3-6 months emergency fund');

    // Risk score
    let risk = 0;
    risk += income ? Math.max(0, (expenses - income) / income * 100) : 50;
    risk += savingsRate < 0.2 ? (0.2 - savingsRate) * 200 : 0;
    risk += dti > 0.4 ? (dti - 0.4) * 150 : 0;
    risk += efMonths < 3 ? (3 - efMonths) * 10 : 0;
    const riskScore = Math.max(0, Math.min(100, Math.round(risk)));

    // Suggestions
    if (savingsRate < 0.2 && income > 0) {
      suggestions.push({
        icon: '💰',
        title: 'Boost Savings Rate',
        description: `Save ₹${formatINR(income * 0.2 - savings)} more to reach 20% savings rate`,
      });
    }
    if (dti > 0.4) {
      suggestions.push({
        icon: '💳',
        title: 'Reduce Debt',
        description: 'Use avalanche method: pay highest interest debt first',
      });
    }
    const entries = Object.entries(byCat).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0));
    if (entries.length > 0) {
      const [cat, amt] = entries[0];
      suggestions.push({
        icon: '✂️',
        title: `Trim '${cat}' Spending`,
        description: `Top expense: ₹${formatINR(amt)}. Set a monthly cap`,
      });
    }

    return { riskScore, alerts, suggestions, savingsRate, dti, efMonths, netCashflow };
  }, [stats]);

  const getRiskColor = (score: number) => {
    if (score < 30) return 'from-green-500 to-emerald-500';
    if (score < 60) return 'from-yellow-500 to-orange-500';
    return 'from-red-500 to-rose-500';
  };

  const getRiskLabel = (score: number) => {
    if (score < 30) return 'Low Risk';
    if (score < 60) return 'Moderate Risk';
    return 'High Risk';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="card">
        <h1 className="text-3xl font-bold mb-2 gradient-text">Financial Dashboard</h1>
        <p className="text-muted">Track your income, expenses, and financial health at a glance</p>
      </div>

      {/* Period Selector */}
      <div className="card py-3">
        <div className="flex flex-wrap gap-4 items-center">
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
          <div className="text-xs text-muted flex items-center gap-2 ml-auto">
            {loading && <span className="spinner w-3 h-3 border-2"></span>}
            {loading ? 'Refreshing…' : '✓ Updated'}
          </div>
        </div>
      </div>

      {/* Key Metrics Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Income Card */}
        <div className="card relative overflow-hidden group hover:scale-105 transition-transform">
          <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-br from-green-500/20 to-emerald-500/20 rounded-full -mr-10 -mt-10"></div>
          <div className="relative">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-2xl">💵</span>
              <span className="text-sm font-medium text-muted">Income</span>
            </div>
            <div className="text-3xl font-bold text-green-600">
              ₹{formatINR(stats?.income ?? 0)}
            </div>
          </div>
        </div>

        {/* Expenses Card */}
        <div className="card relative overflow-hidden group hover:scale-105 transition-transform">
          <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-br from-red-500/20 to-rose-500/20 rounded-full -mr-10 -mt-10"></div>
          <div className="relative">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-2xl">💸</span>
              <span className="text-sm font-medium text-muted">Expenses</span>
            </div>
            <div className="text-3xl font-bold text-red-600 dark:text-red-400">
              ₹{formatINR(stats?.expenses ?? 0)}
            </div>
          </div>
        </div>

        {/* Savings Card */}
        <div className="card relative overflow-hidden group hover:scale-105 transition-transform">
          <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-br from-blue-500/20 to-cyan-500/20 rounded-full -mr-10 -mt-10"></div>
          <div className="relative">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-2xl">🏦</span>
              <span className="text-sm font-medium text-muted">Savings</span>
            </div>
            <div className="text-3xl font-bold text-blue-600 dark:text-blue-400">
              ₹{formatINR(stats?.savings ?? 0)}
            </div>
            <div className="text-xs text-muted mt-1">
              {stats?.income ? `${((stats.savings / stats.income) * 100).toFixed(1)}% rate` : '—'}
            </div>
          </div>
        </div>

        {/* Investments Card */}
        <div className="card relative overflow-hidden group hover:scale-105 transition-transform">
          <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-br from-purple-500/20 to-pink-500/20 rounded-full -mr-10 -mt-10"></div>
          <div className="relative">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-2xl">📈</span>
              <span className="text-sm font-medium text-muted">Investments</span>
            </div>
            <div className="text-3xl font-bold text-purple-600 dark:text-purple-400">
              ₹{formatINR(stats?.investments ?? 0)}
            </div>
          </div>
        </div>
      </div>

      {/* Financial Health & Insights */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Risk Score Card */}
        <div className="card">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <span>🎯</span> Financial Health Score
          </h2>
          {!stats ? (
            <div className="text-center py-8 text-muted">Loading...</div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="text-4xl font-bold bg-gradient-to-r bg-clip-text text-transparent ${getRiskColor(insights.riskScore)}">
                    {100 - insights.riskScore}
                  </div>
                  <div className="text-sm text-muted">out of 100</div>
                </div>
                <div className={`px-4 py-2 rounded-full bg-gradient-to-r ${getRiskColor(insights.riskScore)} text-white font-semibold`}>
                  {getRiskLabel(insights.riskScore)}
                </div>
              </div>

              {/* Progress Ring */}
              <div className="relative w-full h-3 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  className={`h-full bg-gradient-to-r ${getRiskColor(insights.riskScore)} transition-all duration-1000`}
                  style={{ width: `${100 - insights.riskScore}%` }}
                />
              </div>

              {/* Key Ratios */}
              <div className="grid grid-cols-3 gap-3 mt-4">
                <div className="text-center p-2 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="text-xs text-muted mb-1">Savings Rate</div>
                  <div className="font-bold text-blue-600 dark:text-blue-400">
                    {(insights.savingsRate * 100).toFixed(0)}%
                  </div>
                </div>
                <div className="text-center p-2 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="text-xs text-muted mb-1">Debt Ratio</div>
                  <div className="font-bold text-orange-600 dark:text-orange-400">
                    {(insights.dti * 100).toFixed(0)}%
                  </div>
                </div>
                <div className="text-center p-2 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="text-xs text-muted mb-1">E-Fund</div>
                  <div className="font-bold text-green-600 dark:text-green-400">
                    {insights.efMonths.toFixed(1)}m
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Alerts Card */}
        <div className="card">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <span>🔔</span> Alerts & Notifications
          </h2>
          {!stats ? (
            <div className="text-center py-8 text-muted">Loading...</div>
          ) : insights.alerts.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-5xl mb-2">🎉</div>
              <div className="font-semibold text-green-600 dark:text-green-400">All Good!</div>
              <div className="text-sm text-muted">No alerts for this period</div>
            </div>
          ) : (
            <div className="space-y-2">
              {insights.alerts.map((alert, i) => (
                <div key={i} className="p-3 bg-yellow-50 dark:bg-yellow-900/20 border-l-4 border-yellow-500 rounded text-sm">
                  {alert}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions / Suggestions */}
      <div className="card">
        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <span>💡</span> Smart Recommendations
        </h2>
        {stats && insights.suggestions.length > 0 ? (
          <div className="grid md:grid-cols-3 gap-4">
            {insights.suggestions.map((s, i) => (
              <div key={i} className="p-4 bg-gradient-to-br from-blue-50 to-purple-50 dark:from-gray-800 dark:to-gray-800 rounded-xl border border-blue-200 dark:border-blue-800 hover:shadow-lg transition-shadow">
                <div className="text-3xl mb-2">{s.icon}</div>
                <div className="font-semibold mb-1">{s.title}</div>
                <div className="text-sm text-muted">{s.description}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-muted">Add your financial data in Budget Planner to get personalized recommendations.</p>
        )}
      </div>

      {/* Net Cashflow Summary */}
      {stats && (
        <div className={`card border-2 ${insights.netCashflow >= 0 ? 'border-green-500 bg-green-50 dark:bg-green-900/10' : 'border-red-500 bg-red-50 dark:bg-red-900/10'}`}>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-muted mb-1">Net Cashflow</div>
              <div className={`text-3xl font-bold ${insights.netCashflow >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                {insights.netCashflow >= 0 ? '+' : ''}₹{formatINR(insights.netCashflow)}
              </div>
            </div>
            <div className="text-6xl">
              {insights.netCashflow >= 0 ? '📊' : '⚠️'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
