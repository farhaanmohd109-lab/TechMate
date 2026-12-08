import { API_BASE_URL } from "../config/env";

const DEFAULT_TIMEOUT_MS = 35000;
const ASSISTANT_TIMEOUT_MS = 90000;
const REQUIRED_FIELDS = ["intent", "category", "priority", "next_agent", "reason"];

export class ChatServiceError extends Error {
  constructor(message, status = null) {
    super(message);
    this.name = "ChatServiceError";
    this.status = status;
  }
}

export const CHAT_API_CONFIG = {
  baseUrl: API_BASE_URL,
  classifyEndpoint: `${API_BASE_URL}/api/classify`,
  assistantEndpoint: `${API_BASE_URL}/api/assistant`,
  isConnected: true,
};

function extractErrorMessage(payload, statusCode, fallbackLabel = "Request") {
  if (payload && typeof payload === "object") {
    if (payload.error && typeof payload.error.message === "string") {
      const details = Array.isArray(payload.error.details)
        ? payload.error.details
            .map((item) => item?.msg)
            .filter(Boolean)
            .join("; ")
        : "";
      return details ? `${payload.error.message}: ${details}` : payload.error.message;
    }

    if (typeof payload.detail === "string") {
      return payload.detail;
    }
  }

  return `${fallbackLabel} failed (HTTP ${statusCode}).`;
}

function validateClassificationResponse(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new ChatServiceError(
      "Received an unexpected response format from the classification service.",
      502
    );
  }

  for (const field of REQUIRED_FIELDS) {
    if (typeof payload[field] !== "string" || !payload[field].trim()) {
      throw new ChatServiceError(
        `Classification response is missing a valid "${field}" field.`,
        502
      );
    }
  }

  return {
    intent: payload.intent.trim(),
    category: payload.category.trim(),
    priority: payload.priority.trim(),
    next_agent: payload.next_agent.trim(),
    reason: payload.reason.trim(),
  };
}

function validateAssistantResponse(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new ChatServiceError(
      "Received an unexpected response format from the IntelliDesk assistant service.",
      502
    );
  }

  if (typeof payload.active_agent !== "string" || !payload.active_agent.trim()) {
    throw new ChatServiceError(
      'Assistant response is missing a valid "active_agent" field.',
      502
    );
  }

  if (typeof payload.answer !== "string") {
    throw new ChatServiceError(
      'Assistant response is missing a valid "answer" field.',
      502
    );
  }

  return {
    active_agent: payload.active_agent.trim(),
    answer: payload.answer,
    conversation_id:
      typeof payload.conversation_id === "number" ? payload.conversation_id : null,
    employee_id:
      typeof payload.employee_id === "number" ? payload.employee_id : null,
    persisted_message_ids: Array.isArray(payload.persisted_message_ids)
      ? payload.persisted_message_ids
      : [],
    citations: Array.isArray(payload.citations)
      ? payload.citations.filter((c) => typeof c === "string" && c.trim())
      : [],
    escalation_recommended: Boolean(payload.escalation_recommended),
    needs_feedback: Boolean(payload.needs_feedback),
    classification:
      payload.classification && typeof payload.classification === "object"
        ? payload.classification
        : null,
    retrieval:
      payload.retrieval && typeof payload.retrieval === "object"
        ? payload.retrieval
        : null,
    troubleshooting:
      payload.troubleshooting && typeof payload.troubleshooting === "object"
        ? payload.troubleshooting
        : null,
    service_request:
      payload.service_request && typeof payload.service_request === "object"
        ? payload.service_request
        : null,
    feedback:
      payload.feedback && typeof payload.feedback === "object"
        ? payload.feedback
        : null,
    escalation:
      payload.escalation && typeof payload.escalation === "object"
        ? payload.escalation
        : null,
  };
}

async function postJsonWithTimeout(
  endpoint,
  bodyPayload,
  { signal, timeoutMs, serviceLabel, timeoutMessage }
) {
  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), timeoutMs);

  const forwardAbort = () => timeoutController.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException("Request aborted", "AbortError");
    }
    signal.addEventListener("abort", forwardAbort, { once: true });
  }

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(bodyPayload),
      signal: timeoutController.signal,
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      throw new ChatServiceError(
        extractErrorMessage(payload, response.status, serviceLabel),
        response.status
      );
    }

    return payload;
  } catch (error) {
    if (error instanceof ChatServiceError) {
      throw error;
    }

    if (error?.name === "AbortError") {
      if (signal?.aborted) {
        throw error;
      }
      throw new ChatServiceError(timeoutMessage, 504);
    }

    if (error instanceof TypeError) {
      const target = API_BASE_URL || `the API server (${endpoint})`;
      throw new ChatServiceError(
        `Unable to reach ${target}. Verify the FastAPI backend is running on http://127.0.0.1:8000.`,
        0
      );
    }

    throw new ChatServiceError(
      `An unexpected error occurred while contacting ${serviceLabel.toLowerCase()}.`
    );
  } finally {
    clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener("abort", forwardAbort);
    }
  }
}

/**
 * Send an employee query to the FastAPI Classification Agent endpoint.
 */
export async function classifyQuery(query, { signal } = {}) {
  const trimmedQuery = typeof query === "string" ? query.trim() : "";
  if (!trimmedQuery) {
    throw new ChatServiceError("Please enter a non-empty message before sending.", 400);
  }

  const payload = await postJsonWithTimeout(
    CHAT_API_CONFIG.classifyEndpoint,
    { query: trimmedQuery },
    {
      signal,
      timeoutMs: DEFAULT_TIMEOUT_MS,
      serviceLabel: "Classification request",
      timeoutMessage: "The classification request timed out. Please try again.",
    }
  );
  return validateClassificationResponse(payload);
}

/**
 * Send a query, feedback submission, or escalation request to POST /api/assistant.
 */
export async function sendAssistantRequest(
  {
    query = null,
    conversation_id = null,
    employee_id = null,
    feedback = null,
    user_requested_human = false,
    failed_attempts = 0,
    attempted_steps = [],
    unresolved_symptoms = null,
    create_ticket = true,
  } = {},
  { signal } = {}
) {
  const trimmedQuery = typeof query === "string" ? query.trim() : "";
  if (!trimmedQuery && !feedback) {
    throw new ChatServiceError(
      "Please enter a non-empty message or submit feedback before sending.",
      400
    );
  }

  const requestBody = {
    user_requested_human: Boolean(user_requested_human),
    failed_attempts: Number.isInteger(failed_attempts) ? failed_attempts : 0,
    attempted_steps: Array.isArray(attempted_steps)
      ? attempted_steps.filter((step) => typeof step === "string" && step.trim())
      : [],
    create_ticket: Boolean(create_ticket),
  };

  if (trimmedQuery) {
    requestBody.query = trimmedQuery;
  }
  if (typeof conversation_id === "number" && conversation_id > 0) {
    requestBody.conversation_id = conversation_id;
  }
  if (typeof employee_id === "number" && employee_id > 0) {
    requestBody.employee_id = employee_id;
  }
  if (typeof unresolved_symptoms === "string" && unresolved_symptoms.trim()) {
    requestBody.unresolved_symptoms = unresolved_symptoms.trim();
  }
  if (feedback && typeof feedback === "object") {
    requestBody.feedback = {
      resolution_status: feedback.resolution_status,
      rating: Number(feedback.rating),
      ...(typeof feedback.comment === "string" && feedback.comment.trim()
        ? { comment: feedback.comment }
        : {}),
    };
  }

  const payload = await postJsonWithTimeout(
    CHAT_API_CONFIG.assistantEndpoint,
    requestBody,
    {
      signal,
      timeoutMs: ASSISTANT_TIMEOUT_MS,
      serviceLabel: "Assistant request",
      timeoutMessage:
        "The assistant request timed out after 90 seconds. Please try again.",
    }
  );
  return validateAssistantResponse(payload);
}
