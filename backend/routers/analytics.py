# backend/routers/analytics.py
from typing import Dict, Optional, Literal
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import extract, cast
from sqlalchemy.sql.sqltypes import Date
from datetime import datetime

from backend.db.session import SessionLocal
from backend.db.models import FinancialRecord
from backend.core.schemas import AnalyticsResponse

router = APIRouter(tags=["analytics"])

Granularity = Literal["day", "month", "year"]

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def _find_date_column() -> Optional[str]:
    for candidate in ("date", "created_at", "timestamp"):
        if hasattr(FinancialRecord, candidate):
            return candidate
    return None

def _apply_scope_filters(query, granularity: Granularity, period: str):
    date_col_name = _find_date_column()
    has_scope_cols = hasattr(FinancialRecord, "period_granularity") and hasattr(FinancialRecord, "period_key")

    if date_col_name:
        col = getattr(FinancialRecord, date_col_name)
        if granularity == "day":
            try:
                dt = datetime.strptime(period, "%Y-%m-%d").date()
            except ValueError:
                raise ValueError("Invalid 'day' period format. Use YYYY-MM-DD.")
            query = query.filter(cast(col, Date) == dt)
        elif granularity == "month":
            try:
                y, m = period.split("-")
                year = int(y); month = int(m)
            except Exception:
                raise ValueError("Invalid 'month' period format. Use YYYY-MM.")
            query = query.filter(extract("year", col) == year).filter(extract("month", col) == month)
        elif granularity == "year":
            try:
                year = int(period)
            except Exception:
                raise ValueError("Invalid 'year' period format. Use YYYY.")
            query = query.filter(extract("year", col) == year)
        return query

    if has_scope_cols:
        return query.filter(FinancialRecord.period_granularity == granularity)\
                    .filter(FinancialRecord.period_key == period)

    # No filterable column → return all records
    return query

@router.get("/analytics", response_model=AnalyticsResponse)
def analytics(
    granularity: Granularity = Query("month", description="day|month|year"),
    period: str = Query(..., description="YYYY for year, YYYY-MM for month, YYYY-MM-DD for day"),
    db: Session = Depends(get_db),
):
    q = db.query(FinancialRecord)
    try:
        q = _apply_scope_filters(q, granularity, period)
    except ValueError:
        return AnalyticsResponse(
            income=0, expenses=0, savings=0, debts=0, investments=0, currency="INR",
            by_category={}, expense_breakdown={}
        )

    # Load all records for the scope
    records = q.all()

    # Compute totals across all non-upload rows
    # Compute totals across all non-upload rows
    non_upload_records = [r for r in records if (r.note or "").lower() != "upload"]

    # Prefer planner snapshot rows (note == 'planner') if available.
    # This ensures the Dashboard reflects the Budget Planner inputs exactly when a plan exists,
    # rather than summing Plan + Actuals (which causes double counting).
    planner_rows = [r for r in non_upload_records if (r.note or "").lower() == "planner"]
    calc_source = planner_rows if planner_rows else non_upload_records

    income = sum(r.amount for r in calc_source if r.category == "income")
    expenses = sum(r.amount for r in calc_source if r.category == "expense")
    savings = sum(r.amount for r in calc_source if r.category == "savings")
    debts = sum(r.amount for r in calc_source if r.category == "debt")
    investments = sum(r.amount for r in calc_source if r.category == "investment")

    # Use the same source for the breakdown
    breakdown_source = calc_source

    cat_breakdown: Dict[str, float] = {}
    for r in breakdown_source:
        if r.category == "expense":
            key = r.subcategory or "other"
            cat_breakdown[key] = cat_breakdown.get(key, 0.0) + float(r.amount or 0.0)

    return AnalyticsResponse(
        income=float(income or 0.0),
        expenses=float(expenses or 0.0),
        savings=float(savings or 0.0),
        debts=float(debts or 0.0),
        investments=float(investments or 0.0),
        currency="INR",
        by_category=cat_breakdown,
        expense_breakdown=cat_breakdown,  # legacy compat
    )

@router.get("/records")
def records(
    granularity: Granularity = Query("month", description="day|month|year"),
    period: str = Query(..., description="YYYY for year, YYYY-MM for month, YYYY-MM-DD for day"),
    db: Session = Depends(get_db),
):
    """
    Return raw FinancialRecord rows for the given scope. This is used by the frontend
    Budget Planner to show uploaded rows so users can edit/remove them individually.
    """
    q = db.query(FinancialRecord)
    try:
        q = _apply_scope_filters(q, granularity, period)
    except ValueError:
        return []

    rows = q.all()

    def to_dict(r: FinancialRecord):
        return {
            "id": r.id,
            "category": r.category,
            "subcategory": r.subcategory,
            "amount": float(r.amount or 0.0),
            "currency": r.currency,
            "note": r.note,
            "date": r.timestamp.strftime("%Y-%m-%d") if r.timestamp else None,
        }

    return [to_dict(r) for r in rows]
