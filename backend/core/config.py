import os
from pathlib import Path
from dotenv import load_dotenv

# Always load .env from the backend folder
load_dotenv()

class Settings:
    OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
    OPENAI_MODEL = os.getenv("OPENAI_MODEL", "phi3")
    OPENAI_BASE_URL = os.getenv("OPENAI_BASE_URL")  # e.g., http://localhost:1234/v1
    DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./finance.db")
    PORT = int(os.getenv("PORT", 8000))

settings = Settings()

from langgraph.graph import StateGraph, END
from backend.langgraph_workflow.state import WorkflowState
from backend.langgraph_workflow.nodes import (
    input_validation_node,
    data_analysis_node,
    categorization_node,
    goal_prediction_node,
    strategy_generation_node,
    response_formatting_node,
)
