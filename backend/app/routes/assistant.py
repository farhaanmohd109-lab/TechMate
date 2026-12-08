"""Orchestrated multi-agent assistant route powered by LangGraph."""

from functools import lru_cache

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.agents.classification_agent import get_classification_agent
from app.agents.escalation_agent import get_escalation_agent
from app.agents.feedback_agent import get_feedback_agent
from app.agents.retrieval_agent import get_retrieval_agent
from app.agents.service_request_agent import get_service_request_agent
from app.agents.troubleshooting_agent import get_troubleshooting_agent
from app.database import get_db
from app.orchestration import HelpDeskOrchestrator, HelpDeskState, OrchestrationError
from app.schemas.assistant import AssistantRequest, AssistantResponse
from app.schemas.feedback import FeedbackRequest
from app.services import (
    get_chroma_service,
    get_embedding_service,
    get_groq_service,
)
from app.services.chroma_service import ChromaServiceError
from app.services.embedding_service import EmbeddingServiceError
from app.services.groq_service import GroqServiceError

router = APIRouter(prefix="/api", tags=["Assistant"])


@lru_cache(maxsize=1)
def get_helpdesk_orchestrator() -> HelpDeskOrchestrator:
    """Return a singleton HelpDeskOrchestrator reusing shared services and agents."""
    groq_service = get_groq_service()
    embedding_service = get_embedding_service()
    chroma_service = get_chroma_service()
    return HelpDeskOrchestrator(
        classification_agent=get_classification_agent(groq_service=groq_service),
        retrieval_agent=get_retrieval_agent(
            embedding_service=embedding_service,
            chroma_service=chroma_service,
            groq_service=groq_service,
        ),
        troubleshooting_agent=get_troubleshooting_agent(groq_service=groq_service),
        service_request_agent=get_service_request_agent(groq_service=groq_service),
        feedback_agent=get_feedback_agent(),
        escalation_agent=get_escalation_agent(),
    )


@router.post("/assistant", response_model=AssistantResponse)
def run_assistant(
    payload: AssistantRequest,
    db: Session = Depends(get_db),
    orchestrator: HelpDeskOrchestrator = Depends(get_helpdesk_orchestrator),
) -> AssistantResponse:
    """Execute the LangGraph multi-agent workflow for query resolution or feedback."""
    fb_request = (
        FeedbackRequest(
            conversation_id=payload.conversation_id,
            employee_id=payload.employee_id,
            resolution_status=payload.feedback.resolution_status,
            rating=payload.feedback.rating,
            comment=payload.feedback.comment,
        )
        if payload.feedback is not None
        else None
    )

    initial_state: HelpDeskState = {
        "query": payload.query,
        "conversation_id": payload.conversation_id,
        "employee_id": payload.employee_id,
        "user_requested_human": payload.user_requested_human,
        "failed_attempts": payload.failed_attempts,
        "attempted_steps": payload.attempted_steps,
        "unresolved_symptoms": payload.unresolved_symptoms,
        "create_ticket": payload.create_ticket,
        "top_k": payload.top_k,
        "relevance_threshold": payload.relevance_threshold,
        "feedback_input": fb_request,
    }

    try:
        final_state = orchestrator.run(db, initial_state)
    except (
        OrchestrationError,
        ChromaServiceError,
        EmbeddingServiceError,
        GroqServiceError,
    ) as exc:
        db.rollback()
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    return AssistantResponse(
        active_agent=final_state.get("active_agent", "orchestrator"),
        answer=final_state.get("final_answer", ""),
        conversation_id=final_state.get("resolved_conversation_id"),
        employee_id=final_state.get("resolved_employee_id"),
        persisted_message_ids=final_state.get("persisted_message_ids", []),
        citations=final_state.get("citations", []),
        escalation_recommended=bool(final_state.get("escalation_recommended", False)),
        needs_feedback=bool(final_state.get("needs_feedback", False)),
        classification=final_state.get("classification"),
        retrieval=final_state.get("retrieval"),
        troubleshooting=final_state.get("troubleshooting"),
        service_request=final_state.get("service_request"),
        feedback=final_state.get("feedback_result"),
        escalation=final_state.get("escalation_result"),
    )
