
from typing import Dict, List
import json
import re
from langchain.prompts import ChatPromptTemplate
from backend.core.llm import get_llm
from backend.langchain_tools.prompts import SYSTEM_ANALYSIS


def _extract_json_from_text(text: str) -> dict:
    """Extract JSON from text that might contain markdown code blocks or extra text."""
    # Try direct JSON parse first
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    
    # Try to extract JSON from markdown code blocks
    json_match = re.search(r'```(?:json)?\s*(\{.*?\})\s*```', text, re.DOTALL)
    if json_match:
        try:
            return json.loads(json_match.group(1))
        except json.JSONDecodeError:
            pass
    
    # Try to find JSON object in text
    json_match = re.search(r'\{.*\}', text, re.DOTALL)
    if json_match:
        try:
            return json.loads(json_match.group(0))
        except json.JSONDecodeError:
            pass
    
    return {}


def _generate_fallback_recommendations(summary: Dict) -> Dict[str, List[dict]]:
    """Generate heuristic-based recommendations when LLM fails."""
    income = float(summary.get("income", 0) or 0)
    total_expenses = float(summary.get("total_expenses", 0) or 0)
    savings = float(summary.get("savings", 0) or 0)
    debts = float(summary.get("debts", 0) or 0)
    investments = float(summary.get("investments", 0) or 0)
    overspending = summary.get("overspending", {}) or {}
    risk_score = float(summary.get("risk_score", 0) or 0)
    
    goals = []
    actions = []
    
    # Goal 1: Emergency Fund
    emergency_fund_target = total_expenses * 6 if total_expenses > 0 else income * 3
    if emergency_fund_target > 0:
        goals.append({
            "title": "Build Emergency Fund",
            "horizon": "mid",
            "target_amount": round(emergency_fund_target, 2),
            "description": f"Accumulate ₹{round(emergency_fund_target, 2):,} to cover 6 months of expenses in a liquid fund or high-yield savings account."
        })
    
    # Goal 2: Debt Reduction (if debts exist)
    if debts > 0:
        goals.append({
            "title": "Eliminate High-Interest Debt",
            "horizon": "short" if debts < income else "mid",
            "target_amount": round(debts, 2),
            "description": f"Pay off ₹{round(debts, 2):,} in debt using the avalanche method (highest interest first)."
        })
    
    # Goal 3: Retirement Planning
    if income > 0:
        retirement_target = income * 12 * 15  # 15 years of annual income
        goals.append({
            "title": "Retirement Corpus",
            "horizon": "long",
            "target_amount": round(retirement_target, 2),
            "description": f"Build a retirement corpus of ₹{round(retirement_target/10000000, 1)} Cr through NPS, PPF, and equity mutual funds."
        })
    
    # Action 1: Increase Savings Rate
    target_savings_pct = 0.20
    current_savings_pct = (savings / income) if income > 0 else 0
    if current_savings_pct < target_savings_pct and income > 0:
        gap = round(income * (target_savings_pct - current_savings_pct), 2)
        actions.append({
            "title": "Increase Savings Rate to 20%",
            "description": f"Automate a monthly transfer of ₹{gap:,} to reach 20% savings rate. Set up on salary day."
        })
    
    # Action 2: Cut Overspending
    if overspending:
        top_cat = max(overspending, key=overspending.get)
        cut = round(overspending[top_cat] * 0.5, 2)
        actions.append({
            "title": f"Reduce '{top_cat}' Spending",
            "description": f"Cut ₹{cut:,} from {top_cat} (50% of overspend). Set a monthly cap and track weekly."
        })
    
    # Action 3: Tax-Saving Investments
    if income > 0:
        tax_saving_target = min(150000, income * 0.15)  # 80C limit or 15% of income
        actions.append({
            "title": "Maximize Tax Savings (80C)",
            "description": f"Invest ₹{round(tax_saving_target):,} in ELSS, PPF, or NPS to save up to ₹{round(tax_saving_target * 0.3):,} in taxes."
        })
    
    # Action 4: Start SIP
    if investments == 0 and income > 0:
        sip_amount = round(income * 0.10, 2)
        actions.append({
            "title": "Start Systematic Investment Plan (SIP)",
            "description": f"Begin a monthly SIP of ₹{sip_amount:,} in diversified equity mutual funds for long-term wealth creation."
        })
    
    # Action 5: Debt Management (if high debt)
    if debts > 0 and income > 0:
        dti = debts / income
        if dti > 0.4:
            actions.append({
                "title": "Reduce Debt-to-Income Ratio",
                "description": f"Current DTI is {int(dti*100)}%. Aim for <40% by paying ₹{round(debts*0.05, 2):,}/month extra on highest-interest debt."
            })
    
    # Action 6: Health Insurance
    actions.append({
        "title": "Ensure Adequate Health Coverage",
        "description": "Maintain health insurance of at least ₹5-10 lakhs per family member. Claim 80D tax benefits."
    })
    
    return {"goals": goals[:4], "actions": actions[:6]}  # Limit to top items


def propose_goals_and_actions(summary: Dict) -> Dict[str, List[dict]]:
    """
    Use LLM to generate personalized financial goals and action steps.
    Falls back to heuristic-based recommendations if LLM fails.
    """
    llm = get_llm()
    prompt = ChatPromptTemplate.from_messages([
        ("system", SYSTEM_ANALYSIS),
        ("human",
         "Financial Summary:\n"
         "Income: ₹{income}\n"
         "Total Expenses: ₹{total_expenses}\n"
         "Savings: ₹{savings}\n"
         "Debts: ₹{debts}\n"
         "Investments: ₹{investments}\n"
         "Risk Score: {risk_score}\n"
         "Overspending Categories: {overspending}\n\n"
         "Analyze this data and provide personalized financial goals and actionable steps.")
    ])
    
    try:
        messages = prompt.format_messages(
            income=summary.get("income", 0),
            total_expenses=summary.get("total_expenses", 0),
            savings=summary.get("savings", 0),
            debts=summary.get("debts", 0),
            investments=summary.get("investments", 0),
            risk_score=summary.get("risk_score", 0),
            overspending=summary.get("overspending", {})
        )
        
        out = llm.invoke(messages)
        text = (out.content or "").strip()
        
        # Try to extract and parse JSON
        data = _extract_json_from_text(text)
        
        if isinstance(data, dict) and ("goals" in data or "actions" in data):
            # Validate structure
            goals = data.get("goals", [])
            actions = data.get("actions", [])
            
            # Ensure goals have required fields
            valid_goals = []
            for g in goals:
                if isinstance(g, dict) and all(k in g for k in ["title", "horizon", "target_amount", "description"]):
                    valid_goals.append(g)
            
            # Ensure actions have required fields
            valid_actions = []
            for a in actions:
                if isinstance(a, dict) and all(k in a for k in ["title", "description"]):
                    valid_actions.append(a)
            
            # If we got valid data, return it
            if valid_goals or valid_actions:
                return {"goals": valid_goals, "actions": valid_actions}
        
        # If parsing failed or data is invalid, fall back
        print(f"LLM response parsing failed, using fallback. Response: {text[:200]}")
        return _generate_fallback_recommendations(summary)
        
    except Exception as e:
        print(f"LLM invocation failed: {str(e)}, using fallback recommendations")
        return _generate_fallback_recommendations(summary)
