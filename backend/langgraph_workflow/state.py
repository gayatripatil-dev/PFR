
from typing import TypedDict, Dict, List

class WorkflowState(TypedDict):
    input: Dict
    categorized: Dict[str, float]
    risk_score: float
    overspending: Dict[str, float]
    alerts: List[str]
    goals: List[Dict]
    actions: List[Dict]
