# Backend (FastAPI + LangChain + LangGraph)

This backend provides APIs for running the LangGraph workflow, answering natural language queries, and serving analytics.

## Prerequisites
- Python 3.10+
- `pip`
- (Optional) OpenAI API key OR local OpenAI-compatible server (e.g., LM Studio @ `http://localhost:1234/v1`).

## Setup
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```
Edit `.env` for your LLM settings.

## Run
```bash
uvicorn app:app --reload --port 8000
```
Endpoints:
- `GET /api/health`
- `POST /api/analyze` (raw JSON input)
- `GET /api/analytics` (aggregates for charts)
- `POST /api/query` (natural language Q&A)

## Testing
```bash
pytest -q
```
