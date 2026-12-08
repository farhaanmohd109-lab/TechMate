"""Route for evaluating IT escalation criteria and creating support tickets."""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.agents.escalation_agent import (
    EscalationAgent,
    EscalationError,
    get_escalation_agent,
)
from app.database import get_db
from app.schemas.escalation import EscalationRequest, EscalationResponse
from app.services.chroma_service import ChromaServiceError
from app.services.embedding_service import EmbeddingServiceError

router = APIRouter(prefix="/api", tags=["Escalation"])


@router.post("/escalate", response_model=EscalationResponse)
def escalate_issue(
    payload: EscalationRequest,
    response: Response,
    db: Session = Depends(get_db),
    agent: EscalationAgent = Depends(get_escalation_agent),
) -> EscalationResponse:
    """Evaluate policy-based escalation criteria and persist an escalation ticket if needed."""
    try:
        result = agent.evaluate_and_escalate(db, payload)
        response.status_code = (
            status.HTTP_201_CREATED
            if result.ticket.ticket_status == "created"
            else status.HTTP_200_OK
        )
        return result
    except (EscalationError, ChromaServiceError, EmbeddingServiceError) as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
