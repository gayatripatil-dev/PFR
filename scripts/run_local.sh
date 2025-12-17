
#!/usr/bin/env bash
set -e
cd backend && uvicorn app:app --reload --port 8000 &
cd ../frontend && npm install && npm run dev
