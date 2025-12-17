
# Personalized Financial Recommendation System

An intelligent financial planning assistant powered by LangChain and LangGraph that analyzes your financial data to provide personalized recommendations, goals, and actionable insights tailored for Indian users.

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)

## ✨ Features

### 🎯 Core Capabilities
- **Intelligent Financial Analysis**: Automatically analyzes income, expenses, savings, debts, and investments
- **Personalized Recommendations**: AI-powered goals and action steps using LangChain/LangGraph
- **Indian Financial Context**: Recommendations include PPF, NPS, ELSS, mutual funds, and tax-saving strategies (80C, 80D)
- **Risk Assessment**: Comprehensive risk scoring based on DTI ratio, emergency fund, savings rate
- **Smart Alerts**: Proactive notifications for overspending, low savings, high debt, and more
- **Natural Language Queries**: Ask questions like "How can I save ₹20k more per month?"
- **Interactive Dashboard**: Beautiful visualizations of spending patterns and financial health
- **Budget Planning**: Create and track budgets across different time periods (day/month/year)

### 📊 Analytics & Insights
- Income vs Expenses tracking
- Category-wise expense breakdown
- Spending trends over time
- Risk score monitoring
- Emergency fund coverage
- Debt-to-income ratio analysis

### 💬 AI Chat Assistant
- Streaming responses for real-time interaction
- Context-aware financial advice
- Scoped queries (daily, monthly, yearly)
- Practical, actionable recommendations

## 🏗️ Architecture

```
┌─────────────────┐
│   React + Vite  │  Frontend (TypeScript + Tailwind CSS)
│   + Chart.js    │
└────────┬────────┘
         │ HTTP/REST
         ▼
┌─────────────────┐
│   FastAPI       │  Backend (Python)
│   + LangChain   │
│   + LangGraph   │
└────────┬────────┘
         │
    ┌────┴────┐
    │         │
    ▼         ▼
┌────────┐ ┌──────────┐
│ SQLite │ │ LM Studio│  Local LLM (phi3)
│   DB   │ │ OpenAI   │
└────────┘ └──────────┘
```

**Tech Stack:**
- **Backend**: FastAPI, LangChain, LangGraph, SQLAlchemy, Pydantic
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Chart.js
- **Database**: SQLite
- **LLM**: LM Studio (OpenAI-compatible API) with phi3 model

## 🚀 Quick Start

### Prerequisites

- **Python 3.9+** (for backend)
- **Node.js 16+** (for frontend)
- **LM Studio** (for local LLM) - [Download here](https://lmstudio.ai/)

### 1. Clone the Repository

```bash
git clone <repository-url>
cd PFR
```

### 2. Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
# Windows:
venv\Scripts\activate
# Linux/Mac:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Set up environment variables
copy .env.example .env
# Edit .env with your settings

# Initialize database
python -c "from backend.db.session import init_db; init_db()"

# Run backend server
uvicorn backend.app:app --reload --port 8000
```

Backend will be available at: `http://localhost:8000`

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Run development server
npm run dev
```

Frontend will be available at: `http://localhost:5173`

### 4. LM Studio Setup

1. Download and install [LM Studio](https://lmstudio.ai/)
2. Download the **phi3** model (or any other compatible model)
3. Start the local server on port `1234`
4. Ensure the server is running at `http://127.0.0.1:1234/v1`

## 📖 Usage Guide

### Adding Financial Data

1. **Budget Planner**: Navigate to Budget Planner and add your income, expenses, savings, debts, and investments
2. **Upload**: Use the Upload page to bulk import financial data
3. **Select Period**: Choose day/month/year scope for your budget

### Viewing Analysis

1. **Dashboard**: View high-level financial health metrics, risk score, and quick actions
2. **Analytics**: Explore detailed charts and category breakdowns
3. **Goals**: Review AI-generated financial goals and track progress

### Asking Questions

1. **Chat**: Go to the Chat page
2. **Select Scope**: Choose the time period (day/month/year)
3. **Ask Questions**: Type natural language queries like:
   - "How can I reduce my expenses?"
   - "What's my biggest spending category?"
   - "Should I invest more or pay off debt first?"
   - "How much should I save for retirement?"

## 🔧 Configuration

### Environment Variables (.env)

```env
# LLM Settings
OPENAI_API_KEY=lm-studio
OPENAI_MODEL=lm_studio/phi3
OPENAI_BASE_URL=http://127.0.0.1:1234/v1

# Database
DATABASE_URL=sqlite:///./finance.db

# Server
PORT=8000
```

### Customizing LLM

To use a different LLM provider:

1. **OpenAI**: Set `OPENAI_API_KEY` to your actual API key and `OPENAI_BASE_URL` to `https://api.openai.com/v1`
2. **Other Providers**: Update the base URL and API key accordingly

## 📚 API Documentation

### Key Endpoints

#### POST `/api/analyze`
Analyzes financial data and returns personalized recommendations.

**Request:**
```json
{
  "income": 100000,
  "expenses": [
    {"category": "expense", "subcategory": "food", "amount": 15000},
    {"category": "expense", "subcategory": "transport", "amount": 8000}
  ],
  "savings": 20000,
  "debts": 50000,
  "investments": 10000
}
```

**Response:**
```json
{
  "income": 100000,
  "total_expenses": 23000,
  "savings": 20000,
  "debts": 50000,
  "investments": 10000,
  "risk_score": 0.45,
  "overspending_categories": {},
  "alerts": ["💡 Low savings rate (20%). Aim for at least 20% of income."],
  "goals": [...],
  "actions": [...]
}
```

#### GET `/api/analytics`
Returns aggregated financial data for a specific period.

**Query Parameters:**
- `granularity`: "day" | "month" | "year"
- `period`: "YYYY-MM-DD" | "YYYY-MM" | "YYYY"

#### GET `/api/query`
Natural language query endpoint.

**Query Parameters:**
- `q`: Your question
- `granularity`: "day" | "month" | "year"
- `period`: Period string

#### GET `/api/query/stream`
Streaming version of the query endpoint for real-time responses.

## 🧪 Testing

```bash
# Backend tests
cd backend
pytest tests/ -v --cov=backend

# Frontend build test
cd frontend
npm run build
```

## 🐛 Troubleshooting

### Backend Issues

**Problem**: `ModuleNotFoundError: No module named 'backend'`
**Solution**: Ensure you're in the correct directory and virtual environment is activated

**Problem**: Database errors
**Solution**: Delete `finance.db` and reinitialize: `python -c "from backend.db.session import init_db; init_db()"`

### Frontend Issues

**Problem**: Build errors with Tailwind CSS
**Solution**: Run `npm install` again and ensure `tailwind.config.js` is properly configured

**Problem**: API connection errors
**Solution**: Verify backend is running on port 8000 and CORS is enabled

### LLM Issues

**Problem**: LLM not responding
**Solution**: 
1. Check LM Studio is running on port 1234
2. Verify the model is loaded
3. Test the endpoint: `curl http://127.0.0.1:1234/v1/models`

**Problem**: Poor quality recommendations
**Solution**: Try a different model or adjust the prompts in `backend/langchain_tools/prompts.py`

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License.

## 🙏 Acknowledgments

- LangChain & LangGraph for the AI framework
- FastAPI for the excellent web framework
- React & Vite for the modern frontend tooling
- LM Studio for local LLM capabilities

## 📞 Support

For issues and questions:
- Open an issue on GitHub
- Check the troubleshooting section above
- Review the API documentation

---

**Made with ❤️ for better financial planning**
