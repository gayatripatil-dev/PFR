
# backend/routers/plan.py
import os
import json
import logging
from pathlib import Path
from datetime import datetime, timedelta
from typing import List, Dict, Optional, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from backend.db.session import SessionLocal
from backend.db.models import FinancialRecord

router = APIRouter(tags=["plan"])

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

Granularity = Literal["day", "month", "year"]

# ---- Payload models used by BudgetPlanner (scope-aware) ----
class PlannerItem(BaseModel):
    category: str            # expect "expense" for items
    subcategory: Optional[str] = None
    amount: float
    note: Optional[str] = None

class PlanScope(BaseModel):
    """
    Scope used by the planner and analytics.
    - day   -> period: 'YYYY-MM-DD'
    - month -> period: 'YYYY-MM'
    - year  -> period: 'YYYY'
    """
    granularity: Granularity = "month"
    period: str

class PlannerPayload(BaseModel):
    income: float = 0.0
    expenses: List[PlannerItem] = Field(default_factory=list)  # ✅ safe default
    savings: float = 0.0
    debts: float = 0.0
    investments: float = 0.0
    currency: str = "INR"
    scope: PlanScope

def _anchor_timestamp(granularity: Granularity, period: str) -> datetime:
    """Return a canonical datetime anchor for the given scope/period."""
    if granularity == "day":
        try:
            d = datetime.strptime(period, "%Y-%m-%d").date()
        except ValueError:
            raise HTTPException(status_code=422, detail="Invalid 'day' period format. Use YYYY-MM-DD.")
        return datetime(d.year, d.month, d.day)

    if granularity == "month":
        try:
            y, m = period.split("-")
            year = int(y)
            month = int(m)
            if month < 1 or month > 12:
                raise ValueError()
        except Exception:
            raise HTTPException(status_code=422, detail="Invalid 'month' period format. Use YYYY-MM.")
        return datetime(year, month, 1)

    if granularity == "year":
        try:
            year = int(period)
        except Exception:
            raise HTTPException(status_code=422, detail="Invalid 'year' period format. Use YYYY.")
        return datetime(year, 1, 1)

    raise HTTPException(status_code=422, detail="granularity must be one of: day, month, year")

def _scope_range(granularity: Granularity, period: str):
    """Return (start, end) datetimes for the scope as half-open interval [start, end)."""
    if granularity == "day":
        try:
            d = datetime.strptime(period, "%Y-%m-%d")
        except ValueError:
            raise HTTPException(status_code=422, detail="Invalid 'day' period format. Use YYYY-MM-DD.")
        start = d.replace(hour=0, minute=0, second=0, microsecond=0)
        end = start + timedelta(days=1)
        return start, end

    if granularity == "month":
        try:
            y, m = period.split("-")
            year = int(y)
            month = int(m)
            if month < 1 or month > 12:
                raise ValueError()
        except Exception:
            raise HTTPException(status_code=422, detail="Invalid 'month' period format. Use YYYY-MM.")
        start = datetime(year, month, 1)
        # next month
        end = datetime(year + (1 if month == 12 else 0), (1 if month == 12 else month + 1), 1)
        return start, end

    if granularity == "year":
        try:
            year = int(period)
        except Exception:
            raise HTTPException(status_code=422, detail="Invalid 'year' period format. Use YYYY.")
        start = datetime(year, 1, 1)
        end = datetime(year + 1, 1, 1)
        return start, end

    raise HTTPException(status_code=422, detail="granularity must be one of: day, month, year")

def _scope_filters(granularity: Granularity, period: str):
    """Database-agnostic filter expressions for FinancialRecord.timestamp based on scope: [start <= ts < end]."""
    start, end = _scope_range(granularity, period)
    ts = FinancialRecord.timestamp
    return [ts >= start, ts < end]

def _model_to_dict(model: BaseModel) -> Dict[str, object]:
    """Compat helper for Pydantic v1/v2."""
    if hasattr(model, "model_dump"):
        return model.model_dump()  # Pydantic v2
    return model.dict()            # Pydantic v1

@router.post("/plan")
def save_plan(payload: PlannerPayload, db: Session = Depends(get_db)) -> Dict[str, str]:
    """
    Persist planner snapshot into FinancialRecord for the given scope.
    This replaces prior snapshot tagged note='planner' within the same scope.
    """
    try:
        g = payload.scope.granularity
        p = payload.scope.period
        anchor = _anchor_timestamp(g, p)

        # Delete previous planner snapshot for this scope
        q = db.query(FinancialRecord).filter(FinancialRecord.note == "planner")
        for f in _scope_filters(g, p):
            q = q.filter(f)
        logging.info("Deleting planner snapshot for %s:%s", g, p)
        deleted = q.delete(synchronize_session=False)
        db.flush()
        logging.info("Deleted rows: %s", deleted)

        def add_row(category: str, subcategory: Optional[str], amount: float):
            rec = FinancialRecord(
                category=category,
                subcategory=subcategory,
                amount=float(amount or 0.0),
                currency=payload.currency or "INR",
                note="planner",
                timestamp=anchor,
            )
            db.add(rec)

        # Insert totals
        add_row("income", "total", payload.income)
        add_row("savings", "total", payload.savings)
        add_row("debt", "total", payload.debts)
        add_row("investment", "total", payload.investments)

        # Insert each expense item
        for it in payload.expenses:
            if it.category.lower() != "expense":
                continue
            add_row("expense", it.subcategory or "other", it.amount)

        db.commit()

        # Also write the planner payload to a JSON file under project_root/plans
        try:
            # project root is two levels up from this file (project/backend/routers -> project)
            project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
            plans_dir = os.path.join(project_root, 'plans')
            Path(plans_dir).mkdir(parents=True, exist_ok=True)
            safe_period = str(p).replace('/', '_')
            filename = f"plan_{g}_{safe_period}.json"
            file_path = os.path.join(plans_dir, filename)
            with open(file_path, 'w', encoding='utf-8') as fh:
                json.dump(_model_to_dict(payload), fh, indent=2, ensure_ascii=False)
        except Exception as e:
            # Do not fail the API if filesystem write fails; log and continue
            logging.exception('Failed to write plan file to disk: %s', e)

        return {"status": "ok", "scope": f"{g}:{p}"}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logging.exception("save_plan failed: %s", e)
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/plan")
def get_plan(
    granularity: Granularity = Query("month"),
    period: str = Query(..., description="YYYY for year, YYYY-MM for month, YYYY-MM-DD for day"),
    db: Session = Depends(get_db),
) -> Dict[str, object]:
    """
    Fetch the planner snapshot for a given scope, reconstructed from FinancialRecord rows.
    Returns a payload compatible with PlannerPayload (including scope).
    """
    try:
        filters = [FinancialRecord.note == "planner"]
        for f in _scope_filters(granularity, period):
            filters.append(f)

        rows = db.query(FinancialRecord).filter(*filters).all()
        logging.info("Found %d planner rows for %s:%s", len(rows), granularity, period)

        income = sum(r.amount for r in rows if r.category == "income")
        savings = sum(r.amount for r in rows if r.category == "savings")
        debts = sum(r.amount for r in rows if r.category == "debt")
        investments = sum(r.amount for r in rows if r.category == "investment")

        expenses: List[Dict[str, object]] = []
        for r in rows:
            if r.category == "expense":
                expenses.append({
                    "category": "expense",
                    "subcategory": r.subcategory or "other",
                    "amount": float(r.amount or 0.0),
                    "note": r.note,
                })

        currency = rows[0].currency if rows else "INR"

        return {
            "income": float(income or 0.0),
            "expenses": expenses,
            "savings": float(savings or 0.0),
            "debts": float(debts or 0.0),
            "investments": float(investments or 0.0),
            "currency": currency,
            "scope": {"granularity": granularity, "period": period},
        }
    except HTTPException:
        raise
    except Exception as e:
        logging.exception("get_plan failed: %s", e)
        raise HTTPException(status_code=500, detail=str(e))
