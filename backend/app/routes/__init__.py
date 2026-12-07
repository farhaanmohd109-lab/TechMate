"""API route exports for IntelliDesk AI."""

from app.routes.classification import router as classification_router
from app.routes.llm_test import router as llm_test_router

__all__ = ["classification_router", "llm_test_router"]
