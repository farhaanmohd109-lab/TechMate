import { API_BASE_URL } from "../config/env";

const DEFAULT_TIMEOUT_MS = 35000;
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
  isConnected: true,
};

function extractErrorMessage(payload, statusCode) {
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

  return `Classification request failed (HTTP ${statusCode}).`;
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

/**
 * Send an employee query to the FastAPI Classification Agent endpoint.
 */
export async function classifyQuery(query, { signal } = {}) {
  const trimmedQuery = typeof query === "string" ? query.trim() : "";
  if (!trimmedQuery) {
    throw new ChatServiceError("Please enter a non-empty message before sending.", 400);
  }

  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), DEFAULT_TIMEOUT_MS);

  const forwardAbort = () => timeoutController.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException("Request aborted", "AbortError");
    }
    signal.addEventListener("abort", forwardAbort, { once: true });
  }

  try {
    const response = await fetch(CHAT_API_CONFIG.classifyEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: trimmedQuery }),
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
        extractErrorMessage(payload, response.status),
        response.status
      );
    }

    return validateClassificationResponse(payload);
  } catch (error) {
    if (error instanceof ChatServiceError) {
      throw error;
    }

    if (error?.name === "AbortError") {
      if (signal?.aborted) {
        throw error;
      }
      throw new ChatServiceError(
        "The classification request timed out. Please try again.",
        504
      );
    }

    if (error instanceof TypeError) {
      const target = API_BASE_URL || "the API server (/api/classify)";
      throw new ChatServiceError(
        `Unable to reach ${target}. Verify the FastAPI backend is running on http://127.0.0.1:8000.`,
        0
      );
    }

    throw new ChatServiceError(
      "An unexpected error occurred while contacting the classification service."
    );
  } finally {
    clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener("abort", forwardAbort);
    }
  }
}
