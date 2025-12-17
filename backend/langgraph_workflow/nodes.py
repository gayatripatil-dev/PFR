
from typing import Dict
from backend.langchain_tools.analysis_tools import categorize_expenses, compute_risk_score, detect_overspending
from backend.langchain_tools.chains import propose_goals_and_actions

# Input validation
def input_validation_node(state: Dict) -> Dict:
    """Validate and normalize input financial data."""
    data = state.get('input', {})
    
    # Ensure all numeric values are valid
    income = max(0, float(data.get('income', 0)))
    expenses = data.get('expenses', [])
    if not isinstance(expenses, list):
        expenses = []
    savings = max(0, float(data.get('savings', 0)))
    debts = max(0, float(data.get('debts', 0)))
    investments = max(0, float(data.get('investments', 0)))
    
    return {
        'input': {
            'income': income,
            'expenses': expenses,
            'savings': savings,
            'debts': debts,
            'investments': investments,
            'currency': data.get('currency', 'INR'),
        }
    }

# Data analysis
def data_analysis_node(state: Dict) -> Dict:
    """Analyze financial data and compute key metrics."""
    data = state['input']
    breakdown = categorize_expenses(data['expenses'])
    total_expenses = sum(breakdown.values())
    
    # Compute comprehensive risk score
    risk = compute_risk_score(data['income'], total_expenses, data['debts'], data['savings'])
    
    # Detect overspending categories
    overspending = detect_overspending(data['income'], breakdown)
    
    # Generate alerts based on financial health indicators
    alerts = []
    
    # Alert 1: Expenses exceed income
    if total_expenses > data['income'] and data['income'] > 0:
        deficit = total_expenses - data['income']
        alerts.append(f'⚠️ Monthly deficit of ₹{deficit:,.0f}. Expenses exceed income - immediate budget correction needed.')
    
    # Alert 2: High risk score
    if risk > 0.7:
        alerts.append(f'⚠️ High financial risk detected (score: {risk:.2f}/1.0). Review debts and emergency fund.')
    
    # Alert 3: Low savings rate
    if data['income'] > 0:
        savings_rate = data['savings'] / data['income']
        if savings_rate < 0.10:
            alerts.append(f'💡 Low savings rate ({savings_rate*100:.0f}%). Aim for at least 20% of income.')
    
    # Alert 4: High debt-to-income ratio
    if data['income'] > 0 and data['debts'] > 0:
        dti = data['debts'] / data['income']
        if dti > 0.4:
            alerts.append(f'⚠️ High debt burden (DTI: {dti*100:.0f}%). Target below 40% for financial stability.')
    
    # Alert 5: Insufficient emergency fund
    if total_expenses > 0:
        emergency_months = data['savings'] / total_expenses if total_expenses > 0 else 0
        if emergency_months < 3:
            alerts.append(f'💡 Emergency fund covers only {emergency_months:.1f} months. Build 3-6 months buffer.')
    
    # Alert 6: No investments
    if data['investments'] == 0 and data['income'] > 0:
        alerts.append('💡 No investments detected. Consider starting a SIP for long-term wealth creation.')
    
    return {
        'categorized': breakdown,
        'risk_score': risk,
        'overspending': overspending,
        'alerts': alerts[:5],  # Limit to top 5 alerts
    }

# Categorization node (could enrich with tags or priorities)
def categorization_node(state: Dict) -> Dict:
    """Categorize and potentially enrich expense data."""
    # For now, pass through. Could add priority tags, essential vs discretionary, etc.
    return {'categorized': state['categorized']}

# Goal prediction (LLM)
def goal_prediction_node(state: Dict) -> Dict:
    """Use LLM to generate personalized financial goals and actions."""
    data = state['input']
    breakdown = state['categorized']
    total_expenses = sum(breakdown.values())
    
    # Prepare comprehensive summary for LLM
    summary = {
        'income': data['income'],
        'total_expenses': total_expenses,
        'savings': data['savings'],
        'debts': data['debts'],
        'investments': data['investments'],
        'overspending': state['overspending'],
        'risk_score': state['risk_score'],
        'expense_breakdown': breakdown,
    }
    
    out = propose_goals_and_actions(summary)
    return {'goals': out['goals'], 'actions': out['actions']}

# Strategy generation (enhance actions with rule-based suggestions)
def strategy_generation_node(state: Dict) -> Dict:
    """Generate additional strategic recommendations based on financial rules."""
    data = state['input']
    breakdown = state['categorized']
    suggestions = []
    
    income = data['income']
    total_expenses = sum(breakdown.values())
    
    # Rule 1: Savings rate optimization
    target_saving_pct = 0.2 if income > 0 else 0
    current_saving_pct = (data['savings'] / income) if income > 0 else 0
    
    if current_saving_pct < target_saving_pct and income > 0:
        gap = round(income * (target_saving_pct - current_saving_pct), 2)
        suggestions.append({
            'title': 'Optimize Savings Rate',
            'description': f'Increase monthly savings by ₹{gap:,} to reach 20% target. Automate transfers on salary day.'
        })
    
    # Rule 2: Overspending reduction
    if state['overspending']:
        top_cat = max(state['overspending'], key=state['overspending'].get)
        overspend_amount = state['overspending'][top_cat]
        cut = round(overspend_amount * 0.5, 2)
        suggestions.append({
            'title': f'Reduce {top_cat} Spending',
            'description': f'Cut ₹{cut:,} from {top_cat} (50% of overspend). Set weekly spending limits.'
        })
    
    # Rule 3: Debt repayment strategy (if high DTI)
    if income > 0 and data['debts'] > 0:
        dti = data['debts'] / income
        if dti > 0.3:
            extra_payment = round(data['debts'] * 0.05, 2)
            suggestions.append({
                'title': 'Accelerate Debt Repayment',
                'description': f'Pay extra ₹{extra_payment:,}/month on highest-interest debt to reduce DTI from {dti*100:.0f}%.'
            })
    
    # Combine LLM actions with rule-based suggestions (avoid duplicates)
    existing_actions = state.get('actions', [])
    all_actions = existing_actions + suggestions
    
    # Simple deduplication by title similarity
    seen_titles = set()
    unique_actions = []
    for action in all_actions:
        title_key = action['title'].lower()[:20]  # First 20 chars
        if title_key not in seen_titles:
            seen_titles.add(title_key)
            unique_actions.append(action)
    
    return {'actions': unique_actions[:8]}  # Limit to 8 actions

# Response formatting (must match AnalysisOutput exactly)
def response_formatting_node(state: Dict) -> Dict:
    """Format the final response to match API schema."""
    data = state.get('input', {}) or {}
    breakdown = state.get('categorized', {}) or {}
    total_expenses = float(sum(float(v) for v in breakdown.values()))
    
    return {
        'income': float(data.get('income', 0) or 0),
        'total_expenses': total_expenses,
        'savings': float(data.get('savings', 0) or 0),
        'debts': float(data.get('debts', 0) or 0),
        'investments': float(data.get('investments', 0) or 0),
        'risk_score': float(state.get('risk_score', 0.0) or 0.0),
        # Map internal "overspending" state to schema field "overspending_categories"
        'overspending_categories': state.get('overspending', {}) or {},
        'alerts': state.get('alerts', []) or [],
        'goals': state.get('goals', []) or [],
        'actions': state.get('actions', []) or [],
    }
