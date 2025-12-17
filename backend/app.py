from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.routers.health import router as health_router
from backend.routers.analyze import router as analyze_router
from backend.routers.analytics import router as analytics_router
from backend.routers.query import router as query_router

# Optional: include the plan router if present; skip gracefully otherwise
try:
    from backend.routers.plan import router as plan_router
    PLAN_AVAILABLE = True
except Exception:
    plan_router = None
    PLAN_AVAILABLE = False

app = FastAPI(title="Personalized Financial Recommendation System", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router, prefix="/api")
app.include_router(analyze_router, prefix="/api")
app.include_router(analytics_router, prefix="/api")
if PLAN_AVAILABLE and plan_router:
    app.include_router(plan_router, prefix="/api")
app.include_router(query_router, prefix="/api")
