
from pydantic import BaseModel
from typing import List, Optional, Dict, Literal

# ---------- Existing models ----------
class FinancialItem(BaseModel):
    category: str  # income/expense/savings/debt/investment
    subcategory: Optional[str] = None
    amount: float
    note: Optional[str] = None

class AnalysisInput(BaseModel):
    income: float = 0
    expenses: List[FinancialItem] = []
    savings: float = 0
    debts: float = 0
    investments: float = 0
    currency: str = "INR"

class Goal(BaseModel):
    title: str
    horizon: str  # short/mid/long
    target_amount: float
    description: str

class ActionStep(BaseModel):
    title: str
    description: str

class AnalysisOutput(BaseModel):
    income: float
    total_expenses: float
    savings: float
    debts: float
    investments: float
    risk_score: float
    overspending_categories: Dict[str, float]
    alerts: List[str]
    goals: List[Goal]
    actions: List[ActionStep]

# ---------- New: scope + analytics response ----------
Granularity = Literal["day", "month", "year"]

class PlanScope(BaseModel):
    """
    Scope used by the planner and analytics.
    - day   -> period: 'YYYY-MM-DD'
    - month -> period: 'YYYY-MM'
    - year  -> period: 'YYYY'
    """
    granularity: Granularity = "month"
    period: str

class PlanPayload(AnalysisInput):
    """Planner payload extended with scope."""
    scope: PlanScope

class AnalyticsResponse(BaseModel):
    """Shape consumed by frontend Analytics/Dashboard."""
    income: float
    expenses: float
    savings: float
    debts: float
    investments: float
    currency: str = "INR"
    # Frontend supports either 'by_category' or legacy 'expense_breakdown'
    by_category: Dict[str, float] = {}
    # Keep legacy key for backward compatibility (optional)
    expense_breakdown: Dict[str, float] = {}
