# backend/routers/upload.py
# Upload endpoints have been disabled per project configuration.
from fastapi import APIRouter, HTTPException

router = APIRouter(tags=["upload"])

@router.post("/upload")
def upload_disabled():
    raise HTTPException(status_code=410, detail="Upload endpoint removed: upload functionality is disabled in this deployment.")
