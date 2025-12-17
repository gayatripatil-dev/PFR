
# backend/core/llm.py
import os
from langchain_openai import ChatOpenAI  # OpenAI integration lives here in modern LangChain

def get_llm() -> ChatOpenAI:
    """
    Configure LM Studio (OpenAI-compatible) or real OpenAI.
    - LM Studio default base_url: http://localhost:1234/v1
    - LM Studio api_key can be any string (e.g., "lm-studio")
    """
    base_url = os.getenv("OPENAI_BASE_URL", "http://localhost:1234/v1")  # LM Studio default
    api_key  = os.getenv("OPENAI_API_KEY", "lm-studio")                   # LM Studio accepts any key
    model    = os.getenv("OPENAI_MODEL", "phi3")

    # Increased token limit for complete responses
    return ChatOpenAI(
        model=model,
        temperature=0.3,
        max_tokens=1024,    # increased from 256 to allow complete responses
        api_key=api_key,
        base_url=base_url,
        # timeout=90,       # optional server-side client timeout in seconds
    )
