
from typing import Dict, List
from collections import defaultdict

# Basic category caps (% of income) for heuristic overspending detection
CAPS = {
    'housing': 0.3,
    'food': 0.15,
    'transport': 0.1,
    'utilities': 0.1,
    'shopping': 0.1,
    'entertainment': 0.1,
    'healthcare': 0.1,
    'other': 0.1,
}


def categorize_expenses(expenses: List[dict]) -> Dict[str, float]:
    agg = defaultdict(float)
    for e in expenses:
        cat = (e.get('subcategory') or 'other').lower()
        amt = float(e.get('amount', 0))
        agg[cat] += amt
    return dict(agg)


def compute_risk_score(income: float, total_expenses: float, debts: float, savings: float) -> float:
    # Simple risk model: higher debts & expenses relative to income increase risk; savings decreases it
    if income <= 0:
        return 0.8
    expense_ratio = total_expenses / income
    debt_ratio = debts / max(income, 1)
    savings_ratio = savings / max(income, 1)
    risk = 0.5 * min(1.5, expense_ratio) + 0.4 * min(1.5, debt_ratio) - 0.3 * min(1.0, savings_ratio)
    return round(max(0.0, min(1.0, risk)), 3)


def detect_overspending(income: float, breakdown: Dict[str, float]) -> Dict[str, float]:
    alerts = {}
    for cat, amt in breakdown.items():
        cap = CAPS.get(cat, CAPS['other']) * income
        if amt > cap:
            alerts[cat] = round(amt - cap, 2)
    return alerts
