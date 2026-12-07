"""Service layer exports for IntelliDesk AI."""

from app.services.groq_service import (
    DEFAULT_GROQ_MODEL,
    GroqAuthenticationError,
    GroqCompletionResult,
    GroqConfigurationError,
    GroqService,
    GroqServiceError,
    GroqTimeoutError,
    GroqUpstreamError,
    get_groq_service,
)

__all__ = [
    "DEFAULT_GROQ_MODEL",
    "GroqAuthenticationError",
    "GroqCompletionResult",
    "GroqConfigurationError",
    "GroqService",
    "GroqServiceError",
    "GroqTimeoutError",
    "GroqUpstreamError",
    "get_groq_service",
]
