// frontend/src/pages/Goals.tsx
import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { BACKEND_URL } from '../config';

const formatINR = (n: number) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(n ?? 0));

type Goal = {
  title: string;
  horizon: string;
  target_amount: number;
  description: string;
  category?: string;
  progress?: number;
};

export default function Goals() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const load = async () => {
    try {
      setLoading(true);
      // Get current month data by default
      const d = new Date();
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const r = await axios.get(`${BACKEND_URL}/api/analytics`, {
        params: { granularity: 'month', period: `${y}-${m}` },
      });
      setStats(r.data);
    } catch (err) {
      console.error('Goals fetch failed:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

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

  // Generate personalized goals based on financial data
  const personalizedGoals = useMemo(() => {
    const income = stats?.income ?? 0;
    const expenses = stats?.expenses ?? 0;
    const savings = stats?.savings ?? 0;
    const debts = stats?.debts ?? 0;
    const investments = stats?.investments ?? 0;

    const goals: Goal[] = [];
    const savingsRate = income > 0 ? savings / income : 0;
    const efMonths = expenses > 0 ? savings / expenses : 0;

    // Goal 1: Emergency Fund (Short-term)
    const emergencyTarget = expenses * 6;
    const emergencyProgress = emergencyTarget > 0 ? Math.min((savings / emergencyTarget) * 100, 100) : 0;
    goals.push({
      title: 'Build Emergency Fund',
      horizon: 'Short-term (6-12 months)',
      target_amount: emergencyTarget,
      description: 'Secure 6 months of expenses in a liquid fund for financial safety.',
      category: 'Safety',
      progress: emergencyProgress,
    });

    // Goal 2: Debt Freedom (if applicable)
    if (debts > 0) {
      const monthlyDebtPayment = income * 0.15; // Allocate 15% to debt
      const monthsToFreedom = monthlyDebtPayment > 0 ? Math.ceil(debts / monthlyDebtPayment) : 0;
      goals.push({
        title: 'Achieve Debt Freedom',
        horizon: `${monthsToFreedom} months`,
        target_amount: debts,
        description: `Pay off ₹${formatINR(debts)} using the avalanche method (highest interest first).`,
        category: 'Debt',
        progress: 0,
      });
    }

    // Goal 3: Increase Savings Rate (Mid-term)
    if (savingsRate < 0.3) {
      const targetSavings = income * 0.3;
      const currentProgress = (savingsRate / 0.3) * 100;
      goals.push({
        title: 'Achieve 30% Savings Rate',
        horizon: 'Mid-term (1-2 years)',
        target_amount: targetSavings,
        description: 'Build financial discipline by saving 30% of your monthly income consistently.',
        category: 'Savings',
        progress: currentProgress,
      });
    }

    // Goal 4: Investment Portfolio (Long-term)
    const investmentTarget = income * 12 * 10; // 10 years of annual income
    const investmentProgress = investmentTarget > 0 ? Math.min((investments / investmentTarget) * 100, 100) : 0;
    goals.push({
      title: 'Build Wealth Portfolio',
      horizon: 'Long-term (5-10 years)',
      target_amount: investmentTarget,
      description: 'Create a diversified investment portfolio through SIPs, mutual funds, and equity.',
      category: 'Wealth',
      progress: investmentProgress,
    });

    // Goal 5: Retirement Corpus (Long-term)
    const retirementTarget = income * 12 * 20; // 20 years of annual income
    const retirementProgress = investmentTarget > 0 ? Math.min((investments / retirementTarget) * 100, 100) : 0;
    goals.push({
      title: 'Retirement Planning',
      horizon: 'Long-term (20+ years)',
      target_amount: retirementTarget,
      description: 'Secure your future with NPS, PPF, and equity mutual funds for retirement.',
      category: 'Retirement',
      progress: retirementProgress,
    });

    // Goal 6: Tax Optimization
    const taxSavingTarget = Math.min(150000, income * 0.15);
    goals.push({
      title: 'Maximize Tax Savings',
      horizon: 'Annual',
      target_amount: taxSavingTarget,
      description: `Invest ₹${formatINR(taxSavingTarget)} in 80C instruments (ELSS, PPF, NPS) to save taxes.`,
      category: 'Tax',
      progress: 0,
    });

    return goals;
  }, [stats]);

  const getHorizonColor = (horizon: string) => {
    if (horizon.includes('Short')) return 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200';
    if (horizon.includes('Mid')) return 'bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200';
    if (horizon.includes('Long') || horizon.includes('Annual')) return 'bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-200';
    return 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200';
  };

  const getCategoryIcon = (category?: string) => {
    switch (category) {
      case 'Safety': return '🛡️';
      case 'Debt': return '💳';
      case 'Savings': return '💰';
      case 'Wealth': return '📈';
      case 'Retirement': return '🏖️';
      case 'Tax': return '📋';
      default: return '🎯';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="card">
        <h1 className="text-3xl font-bold mb-2 gradient-text">Your Financial Goals</h1>
        <p className="text-muted">
          Personalized recommendations based on your current financial situation.
          Track your progress and achieve financial freedom.
        </p>
      </div>

      {/* Financial Overview */}
      {stats && (
        <div className="grid md:grid-cols-4 gap-4">
          <div className="card">
            <div className="text-sm text-muted mb-1">Monthly Income</div>
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">
              ₹{formatINR(stats.income)}
            </div>
          </div>
          <div className="card">
            <div className="text-sm text-muted mb-1">Current Savings</div>
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
              ₹{formatINR(stats.savings)}
            </div>
          </div>
          <div className="card">
            <div className="text-sm text-muted mb-1">Investments</div>
            <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
              ₹{formatINR(stats.investments)}
            </div>
          </div>
          <div className="card">
            <div className="text-sm text-muted mb-1">Savings Rate</div>
            <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
              {stats.income > 0 ? ((stats.savings / stats.income) * 100).toFixed(1) : 0}%
            </div>
          </div>
        </div>
      )}

      {/* Goals Grid */}
      {loading ? (
        <div className="card">
          <div className="text-center py-8">Loading your personalized goals...</div>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {personalizedGoals.map((goal, idx) => (
            <div key={idx} className="card hover:shadow-xl transition-all duration-300">
              {/* Goal Header */}
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{getCategoryIcon(goal.category)}</span>
                  <div>
                    <h3 className="text-lg font-semibold">{goal.title}</h3>
                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${getHorizonColor(goal.horizon)}`}>
                      {goal.horizon}
                    </span>
                  </div>
                </div>
              </div>

              {/* Goal Description */}
              <p className="text-sm text-muted mb-3">{goal.description}</p>

              {/* Target Amount */}
              <div className="mb-3">
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-muted">Target Amount</span>
                  <span className="font-semibold">₹{formatINR(goal.target_amount)}</span>
                </div>

                {/* Progress Bar */}
                {goal.progress !== undefined && (
                  <>
                    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 mb-1">
                      <div
                        className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(goal.progress, 100)}%` }}
                      />
                    </div>
                    <div className="text-xs text-muted text-right">
                      {goal.progress.toFixed(1)}% Complete
                    </div>
                  </>
                )}
              </div>


            </div>
          ))}
        </div>
      )}

      {/* Tips Section */}
      <div className="card bg-gradient-to-r from-blue-50 to-purple-50 dark:from-gray-800 dark:to-gray-800 border-2 border-blue-200 dark:border-blue-800">
        <h3 className="text-lg font-semibold mb-3">💡 Pro Tips for Achieving Your Goals</h3>
        <ul className="space-y-2 text-sm">
          <li className="flex items-start gap-2">
            <span className="text-green-600 dark:text-green-400 font-bold">✓</span>
            <span>Automate your savings on salary day to ensure consistency</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-green-600 dark:text-green-400 font-bold">✓</span>
            <span>Review and adjust your goals quarterly based on income changes</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-green-600 dark:text-green-400 font-bold">✓</span>
            <span>Prioritize high-interest debt before aggressive investing</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-green-600 dark:text-green-400 font-bold">✓</span>
            <span>Diversify investments across equity, debt, and gold for balanced growth</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
