# backend/routers/query.py
from typing import Dict, Any, Optional, Literal
from fastapi import APIRouter, Depends, Request, HTTPException, Query
from starlette.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import extract, cast
from sqlalchemy.sql.sqltypes import Date
from datetime import datetime

from backend.db.session import SessionLocal
from backend.db.models import FinancialRecord
from backend.core.llm import get_llm
from langchain_core.prompts import ChatPromptTemplate

router = APIRouter(tags=["query"])  # Mounted under /api in app.py

# ---------- DB dependency ----------
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

Granularity = Literal["day", "month", "year"]

# add default period value (current month)
current_month = datetime.now().strftime("%Y-%m")

# ---------- Helpers ----------
def _apply_scope_filters(query, granularity: Granularity, period: str):
    """
    WHERE filters for FinancialRecord.timestamp based on scope:
      - day   : YYYY-MM-DD
      - month : YYYY-MM
      - year  : YYYY
    """
    # Use timestamp column (exists in your model)
    col = FinancialRecord.timestamp

    if granularity == "day":
        try:
            dt = datetime.strptime(period, "%Y-%m-%d").date()
        except ValueError:
            raise HTTPException(status_code=422, detail="Invalid 'day' period format. Use YYYY-MM-DD.")
        return query.filter(cast(col, Date) == dt)

    if granularity == "month":
        try:
            y, m = period.split("-")
            year = int(y)
            month = int(m)
        except Exception:
            raise HTTPException(status_code=422, detail="Invalid 'month' period format. Use YYYY-MM.")
        return query.filter(extract("year", col) == year).filter(extract("month", col) == month)

    if granularity == "year":
        try:
            year = int(period)
        except Exception:
            raise HTTPException(status_code=422, detail="Invalid 'year' period format. Use YYYY.")
        return query.filter(extract("year", col) == year)

    raise HTTPException(status_code=422, detail="granularity must be one of: day, month, year")

def _format_inr(n: float) -> str:
    try:
        return f"{int(round(n)):,}"
    except Exception:
        return str(n)

def get_summary(db: Session, granularity: Granularity, period: str) -> Dict[str, Any]:
    """
    Scoped summary used by query routes and prompt.
    """
    q = db.query(FinancialRecord)
    q = _apply_scope_filters(q, granularity, period)
    rows = q.all()

    income = sum(r.amount for r in rows if r.category == "income")
    expenses = sum(r.amount for r in rows if r.category == "expense")
    savings = sum(r.amount for r in rows if r.category == "savings")
    debts = sum(r.amount for r in rows if r.category == "debt")
    investments = sum(r.amount for r in rows if r.category == "investment")

    # Breakdown
    by_cat: Dict[str, float] = {}
    for r in rows:
        if r.category == "expense":
            k = r.subcategory or "other"
            by_cat[k] = by_cat.get(k, 0.0) + float(r.amount or 0.0)

    # Top 5 categories (sorted)
    top = sorted(by_cat.items(), key=lambda kv: kv[1], reverse=True)[:5]

    return {
        "income": float(income or 0.0),
        "expenses": float(expenses or 0.0),
        "savings": float(savings or 0.0),
        "debts": float(debts or 0.0),
        "investments": float(investments or 0.0),
        "currency": "INR",
        "by_category": by_cat,
        "top_categories": [{"name": k, "amount": float(v)} for k, v in top],
        "scope": {"granularity": granularity, "period": period},
    }

def build_prompt():
    base = (
        "You are a personal finance assistant in India. Provide clear, practical, and actionable advice. "
        "Give detailed recommendations in a well-structured format with numbered points or paragraphs. "
        "Aim for 200-300 words. Be specific with ₹ amounts and percentages. "
        "Consider the user's question and the scoped financial summary provided."
    )
    return ChatPromptTemplate.from_messages([
        ("system", base),
        ("human",
         "Question: {q}\n"
         "Scope: {summary[scope]}\n"
         "Income: ₹{income}\nExpenses: ₹{expenses}\nSavings: ₹{savings}\nDebts: ₹{debts}\nInvestments: ₹{investments}\n"
         "Top categories (₹): {summary[top_categories]}")
    ])

# ---------- Non-streaming route ----------
@router.get("/query")
def query(
    q: str,
    granularity: Granularity = Query("month", description="day|month|year"),
    period: str = Query(current_month, description="YYYY / YYYY-MM / YYYY-MM-DD"),
    db: Session = Depends(get_db),
):
    summary = get_summary(db, granularity, period)

    # Format amounts for prompt
    context = {
        "q": q,
        "summary": summary,
        "income": _format_inr(summary["income"]),
        "expenses": _format_inr(summary["expenses"]),
        "savings": _format_inr(summary["savings"]),
        "debts": _format_inr(summary["debts"]),
        "investments": _format_inr(summary["investments"]),
    }

    prompt = build_prompt()
    llm = get_llm()
    messages = prompt.format_messages(**context)

    try:
        out = llm.invoke(messages)
        text = getattr(out, "content", None)
        if not isinstance(text, str) or not text.strip():
            text = str(out)
        return {"answer": text, "summary": summary}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ---------- Streaming route ----------
@router.get("/query/stream")
def query_stream(
    q: str,
    granularity: Granularity = Query("month", description="day|month|year"),
    period: str = Query(current_month, description="YYYY / YYYY-MM / YYYY-MM-DD"),
    request: Request = None,
    db: Session = Depends(get_db),
):
    summary = get_summary(db, granularity, period)

    context = {
        "q": q,
        "summary": summary,
        "income": _format_inr(summary["income"]),
        "expenses": _format_inr(summary["expenses"]),
        "savings": _format_inr(summary["savings"]),
        "debts": _format_inr(summary["debts"]),
        "investments": _format_inr(summary["investments"]),
    }

    prompt = build_prompt()
    llm = get_llm()
    messages = prompt.format_messages(**context)

    def generator():
        try:
            for chunk in getattr(llm, "stream")(messages):
                # Basic disconnect check (avoid errors if client drops)
                if request and request.client is None:
                    break
                text = getattr(chunk, "content", "") or ""
                if text:
                    yield text
            yield "\n"
        except Exception as e:
            yield f"\n[stream-error] {str(e)}\n"

    return StreamingResponse(generator(), media_type="text/plain")

# Example JavaScript client code (to be removed in production)
"""
const q = encodeURIComponent("How can I save more this month?");
const url = `http://localhost:8000/api/query/stream?q=${q}&granularity=month&period=2025-12`;
fetch(url)
  .then(res => res.text())
  .then(console.log)
  .catch(console.error);
"""
