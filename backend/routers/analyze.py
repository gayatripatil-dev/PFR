
# backend/routers/analyze.py
from fastapi import APIRouter, HTTPException
from backend.core.schemas import AnalysisInput, AnalysisOutput, Goal, ActionStep
from backend.langgraph_workflow.graph import build_graph

router = APIRouter(tags=["analyze"])

_graph = None

@router.post("/analyze", response_model=AnalysisOutput)
def analyze(payload: AnalysisInput):
    """
    Run the LangGraph pipeline and normalize its result so it matches AnalysisOutput.
    This prevents Pydantic validation errors if upstream nodes return partial state.
    """
    global _graph
    if _graph is None:
        _graph = build_graph()

    try:
        # If build_graph() returns a Runnable/CompiledGraph, invoke() is correct.
        # If it returns an async graph, you may need: result = await _graph.ainvoke(...)
        result = _graph.invoke({"input": payload.dict()}) or {}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    # ---- Normalize keys defensively ----
    normalized = {
        "income": result.get("income", payload.income),
        "total_expenses": result.get(
            "total_expenses",
            sum(e.amount for e in payload.expenses) if payload.expenses else 0.0,
        ),
        "savings": result.get("savings", payload.savings),
        "debts": result.get("debts", payload.debts),
        "investments": result.get("investments", payload.investments),
        "risk_score": float(result.get("risk_score", 0.0)),
        "overspending_categories": result.get(
            "overspending_categories", result.get("overspending", {})
        ) or {},
        "alerts": result.get("alerts", []) or [],
        "goals": result.get("goals", []) or [],
        "actions": result.get("actions", []) or [],
    }

    # Cast lists to the expected Pydantic models (ignore bad items)
    try:
        normalized["goals"] = [Goal(**g) for g in normalized["goals"] if isinstance(g, dict)]
    except Exception:
        normalized["goals"] = []
    try:
        normalized["actions"] = [ActionStep(**a) for a in normalized["actions"] if isinstance(a, dict)]
    except Exception:
        normalized["actions"] = []

    return AnalysisOutput(**normalized)
