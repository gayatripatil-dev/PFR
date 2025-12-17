
param()
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd backend; uvicorn app:app --reload --port 8000" -WindowStyle Normal
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd frontend; npm install; npm run dev" -WindowStyle Normal
