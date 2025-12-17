
import requests

BASE = 'http://localhost:8000'

def test_health():
    r = requests.get(f'{BASE}/api/health')
    assert r.status_code == 200


def test_analyze():
    payload = {
        "income": 100000,
        "expenses": [
            {"category": "expense", "subcategory": "food", "amount": 20000},
            {"category": "expense", "subcategory": "housing", "amount": 35000}
        ],
        "savings": 10000,
        "debts": 20000,
        "investments": 50000,
        "currency": "INR"
    }
    r = requests.post(f'{BASE}/api/analyze', json=payload)
    assert r.status_code == 200
    data = r.json()
    assert 'risk_score' in data
    assert 'goals' in data
