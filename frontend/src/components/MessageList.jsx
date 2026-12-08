import {
  AlertCircle,
  AlertTriangle,
  Bot,
  CheckCircle2,
  ClipboardList,
  Headphones,
  Info,
  Loader2,
  ShieldAlert,
  Ticket,
  User,
  Wrench,
} from "lucide-react";
import FeedbackForm from "./FeedbackForm";

const UPPERCASE_HEADING_TOKENS = new Set([
  "IT",
  "VPN",
  "MFA",
  "DNS",
  "USB",
  "OS",
  "API",
  "SSO",
  "ID",
]);

const GENERIC_SOURCE_CATEGORIES = new Set([
  "general",
  "company_it_policies",
  "escalation_policies",
  "historical_support_tickets",
]);

const POLICY_RULE_LABELS = {
  "KB-ESCALATION-001": "Security Incident Response",
  "KB-ESCALATION-002": "Service Outage Handling",
  "KB-ESCALATION-003": "Work-Blocking Issue",
  "KB-ESCALATION-004": "Persistent Technical Issue",
  "KB-ESCALATION-005": "Service Request & Approvals",
  "KB-ESCALATION-006": "Specialist Review",
  "KB-ESCALATION-007": "Employee Support Request",
  "KB-ESCALATION-008": "Physical Safety Hazard",
};

function formatDynamicPhrase(rawSlug) {
  if (typeof rawSlug !== "string" || !rawSlug.trim()) {
    return "";
  }
  return rawSlug
    .trim()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((token) => {
      const upper = token.toUpperCase();
      if (upper === "AND") return "&";
      if (upper === "WIFI") return "Wi-Fi";
      if (UPPERCASE_HEADING_TOKENS.has(upper)) return upper;
      return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
    })
    .join(" ");
}

function stripLeadingStepNumber(stepText) {
  if (typeof stepText !== "string") {
    return "";
  }
  return stepText.replace(/^\s*\d+[.)]\s*/, "").trim();
}

/**
 * Strip internal PDF filenames, page numbers, and KB/HIST identifiers for display only.
 * Original response fields in assistantData remain untouched internally.
 */
function formatDisplayText(text) {
  if (typeof text !== "string") {
    return "";
  }
  return text
    .replace(/\s*\((?:Sources?:\s*)?[^)]*\.pdf[^)]*\)/gi, "")
    .replace(/\s*\((?:Sources?:\s*)?(?:KB-[A-Z]+-\d+|HIST-\d+)[^)]*\)/gi, "")
    .replace(
      /,?\s*\b(?:based on|from|per|see|in)\s+[a-z0-9_-]+\.pdf(?:\s*,?\s*pages?\s*\d+(?:\s*[-–]\s*\d+)?)?/gi,
      ""
    )
    .replace(
      /\b[a-z0-9_-]+\.pdf(?:\s*,?\s*(?:\(?\s*pages?\s*\d+(?:\s*[-–]\s*\d+)?\s*\)?))?/gi,
      ""
    )
    .replace(/\bpolicy\s+(?:KB-[A-Z]+-\d+|HIST-\d+)\b/gi, "company escalation policy")
    .replace(/\b(?:KB-[A-Z]+-\d+|HIST-\d+)\b\s*[—:-]?\s*/gi, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+([.,;:])/g, "$1")
    .replace(/,\s*\./g, ".")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function formatPolicyRuleLabel(policyRef) {
  if (typeof policyRef !== "string" || !policyRef.trim()) {
    return "";
  }
  const kbMatch = policyRef.match(/\b(KB-ESCALATION-\d+)\b/i);
  if (kbMatch) {
    const label = POLICY_RULE_LABELS[kbMatch[1].toUpperCase()];
    if (label) {
      return label;
    }
  }
  return "Standard IT Escalation Guidelines";
}

function formatCategoryHeading(categorySlug) {
  if (typeof categorySlug !== "string" || !categorySlug.trim()) {
    return "";
  }
  const normalized = categorySlug.trim().toLowerCase();
  if (GENERIC_SOURCE_CATEGORIES.has(normalized) || normalized === "other") {
    return "";
  }
  if (normalized.endsWith("_troubleshooting")) {
    const topic = formatDynamicPhrase(normalized.slice(0, -"_troubleshooting".length));
    return topic ? `${topic} Support` : "";
  }
  if (normalized.endsWith("_management")) {
    const topic = formatDynamicPhrase(normalized.slice(0, -"_management".length));
    return topic ? `${topic} Assistance` : "";
  }
  if (normalized.endsWith("_policies")) {
    const topic = formatDynamicPhrase(normalized.slice(0, -"_policies".length));
    return topic ? `${topic} Guidance` : "";
  }
  if (normalized.endsWith("_procedures")) {
    const topic = formatDynamicPhrase(normalized.slice(0, -"_procedures".length));
    return topic ? `${topic} Guidance` : "";
  }
  const topic = formatDynamicPhrase(normalized);
  return topic ? `${topic} Support` : "";
}

function deriveServiceRequestHeading(serviceRequest) {
  if (
    !serviceRequest?.sufficient_knowledge_found ||
    serviceRequest.request_category === "unsupported_request"
  ) {
    return "IT Service Desk Assistance";
  }
  const phrase = formatDynamicPhrase(serviceRequest.request_category);
  if (!phrase) {
    return "IT Service Request";
  }
  if (/\b(?:Request|Assistance|Support)$/i.test(phrase)) {
    return phrase;
  }
  return `${phrase} Request`;
}

function deriveGuidanceHeading(assistantData) {
  const {
    classification,
    retrieval,
    troubleshooting,
    service_request: serviceRequest,
    feedback,
    escalation,
  } = assistantData;

  if (serviceRequest) {
    return deriveServiceRequestHeading(serviceRequest);
  }

  if (!troubleshooting && escalation) {
    if (retrieval && !retrieval.sufficient_knowledge_found) {
      return "IT Service Desk Assistance";
    }
    if (feedback) {
      return "Support Follow-Up";
    }
    return "IT Support Escalation";
  }

  if (!troubleshooting && feedback) {
    return "Support Follow-Up";
  }

  const sources = Array.isArray(retrieval?.sources) ? retrieval.sources : [];
  for (const src of sources) {
    const heading = formatCategoryHeading(src?.category);
    if (heading) {
      return heading;
    }
  }

  if (classification?.category && classification.category !== "other") {
    const clsTopic = formatDynamicPhrase(classification.category);
    if (clsTopic) {
      return `${clsTopic} Assistance`;
    }
  }

  return troubleshooting ? "Troubleshooting Guidance" : "IT Support Guidance";
}

function getEscalationPriorityModifier(priority) {
  const normalized = (priority || "").toLowerCase();
  if (normalized === "p1") {
    return "priority-badge--high";
  }
  if (normalized === "p2" || normalized === "p3") {
    return "priority-badge--medium";
  }
  return "priority-badge--low";
}

function EscalationCard({ escalation }) {
  if (!escalation) {
    return null;
  }

  const {
    escalation_recommended: recommended,
    escalation_reason: reason,
    priority,
    policy_reference: policyRef,
    structured_summary: summary,
    missing_information: missingInfo = [],
    ticket,
  } = escalation;

  const ticketStatus = ticket?.ticket_status;
  const isCreated = ticketStatus === "created" && Boolean(ticket?.ticket_id);
  const isRecommendedOnly = ticketStatus === "recommended_only";
  const policyRule = formatPolicyRuleLabel(policyRef);

  return (
    <section
      className={`escalation-card ${
        isCreated
          ? "escalation-card--created"
          : isRecommendedOnly
            ? "escalation-card--recommended"
            : "escalation-card--neutral"
      }`}
      aria-label="Escalation details"
    >
      <div className="escalation-card__header">
        <div className="escalation-card__title-wrap">
          {isCreated ? (
            <Ticket size={16} aria-hidden="true" />
          ) : (
            <ShieldAlert size={16} aria-hidden="true" />
          )}
          <span className="escalation-card__title">
            {isCreated
              ? `Escalation Ticket Created: ${ticket.ticket_id}`
              : recommended
                ? "IT Support Escalation Recommended"
                : "Support Review Summary"}
          </span>
        </div>

        <span className={`priority-badge ${getEscalationPriorityModifier(priority)}`}>
          {priority ? `Priority ${priority}` : "Priority Unassigned"}
        </span>
      </div>

      {summary && (
        <p className="escalation-card__summary">{formatDisplayText(summary)}</p>
      )}

      {reason && (
        <p className="escalation-card__meta-line">
          <strong>Reason:</strong> {formatDisplayText(reason)}
        </p>
      )}

      {policyRule && (
        <p className="escalation-card__meta-line">
          <strong>Support Guideline:</strong> {policyRule}
        </p>
      )}

      {isRecommendedOnly && (
        <p className="escalation-card__ticket-note">
          No support ticket was created automatically. Please request human
          escalation or contact the IT Service Desk if you need a ticket opened.
        </p>
      )}

      {Array.isArray(missingInfo) && missingInfo.length > 0 && (
        <div className="escalation-card__missing">
          <strong>Helpful Details for IT Support:</strong>
          <ul>
            {missingInfo.map((item, idx) => (
              <li key={idx}>{formatDisplayText(item)}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function AssistantMessageCard({
  message,
  onSubmitFeedback,
  onRequestEscalation,
}) {
  const assistantData = message.assistantData;
  const legacyClassification = message.classification;

  if (!assistantData && legacyClassification) {
    return (
      <article className="message-row message-row--assistant">
        <div
          className="message-avatar message-avatar--assistant"
          aria-hidden="true"
        >
          <Bot size={16} />
        </div>

        <div className="message-bubble message-bubble--assistant">
          <div className="message-bubble__meta message-bubble__meta--assistant">
            <span className="message-bubble__sender">IntelliDesk AI</span>
            <time className="message-bubble__time">{message.timestamp}</time>
          </div>
          <p className="guidance-summary">
            Your IT support request has been received.
          </p>
        </div>
      </article>
    );
  }

  const {
    active_agent: activeAgent,
    answer,
    escalation_recommended: escalationRecommended,
    needs_feedback: needsFeedback,
    retrieval,
    troubleshooting,
    service_request: serviceRequest,
    feedback,
    escalation,
  } = assistantData;

  const feedbackState = message.feedbackState || { status: "idle" };
  const escalationState = message.escalationState || { status: "idle" };

  const followUpEscalation =
    escalationState.response?.escalation ||
    feedbackState.response?.escalation ||
    escalation ||
    null;

  const showEscalationButton =
    !followUpEscalation &&
    activeAgent !== "feedback_agent" &&
    typeof onRequestEscalation === "function";

  const isEscalationSubmitting = escalationState.status === "submitting";
  const isFeedbackSubmitting = feedbackState.status === "submitting";
  const dynamicHeading = deriveGuidanceHeading(assistantData);

  return (
    <article className="message-row message-row--assistant">
      <div
        className="message-avatar message-avatar--assistant"
        aria-hidden="true"
      >
        <Bot size={16} />
      </div>

      <div className="message-bubble message-bubble--assistant">
        <div className="message-bubble__meta message-bubble__meta--assistant">
          <span className="message-bubble__sender">IntelliDesk AI</span>
          <time className="message-bubble__time">{message.timestamp}</time>
        </div>

        {troubleshooting && (
          <div className="guidance-section">
            <div className="guidance-heading-row">
              <Wrench size={15} aria-hidden="true" />
              <h2 className="guidance-heading">{dynamicHeading}</h2>
            </div>

            <p className="guidance-summary">
              {formatDisplayText(troubleshooting.summary)}
            </p>

            {Array.isArray(troubleshooting.safety_warnings) &&
              troubleshooting.safety_warnings.length > 0 && (
                <div className="safety-warning-box" role="alert">
                  <AlertTriangle size={16} aria-hidden="true" />
                  <div>
                    <strong>Safety & Security Notice</strong>
                    <ul>
                      {troubleshooting.safety_warnings.map((warning, idx) => (
                        <li key={idx}>{formatDisplayText(warning)}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

            {Array.isArray(troubleshooting.steps) &&
              troubleshooting.steps.length > 0 && (
                <div className="guidance-block">
                  <h3 className="guidance-block__title">Recommended Steps</h3>
                  <ol className="guidance-steps">
                    {troubleshooting.steps.map((step, idx) => (
                      <li key={idx}>
                        {formatDisplayText(stripLeadingStepNumber(step))}
                      </li>
                    ))}
                  </ol>
                </div>
              )}

            {troubleshooting.verification && (
              <div className="verification-box">
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>
                  <strong>Verification:</strong>{" "}
                  {formatDisplayText(troubleshooting.verification)}
                </span>
              </div>
            )}

            {troubleshooting.escalation_guidance && !followUpEscalation && (
              <p className="guidance-escalation-note">
                <strong>Escalation Guidance:</strong>{" "}
                {formatDisplayText(troubleshooting.escalation_guidance)}
              </p>
            )}
          </div>
        )}

        {!troubleshooting && serviceRequest && (
          <div className="guidance-section">
            <div className="guidance-heading-row">
              <ClipboardList size={15} aria-hidden="true" />
              <h2 className="guidance-heading">{dynamicHeading}</h2>
            </div>

            <p className="guidance-summary">
              {formatDisplayText(serviceRequest.summary)}
            </p>

            {Array.isArray(serviceRequest.required_information) &&
              serviceRequest.required_information.length > 0 && (
                <div className="guidance-block">
                  <h3 className="guidance-block__title">Required Information</h3>
                  <ul className="guidance-bullets">
                    {serviceRequest.required_information.map((item, idx) => (
                      <li key={idx}>{formatDisplayText(item)}</li>
                    ))}
                  </ul>
                </div>
              )}

            {Array.isArray(serviceRequest.approval_requirements) &&
              serviceRequest.approval_requirements.length > 0 && (
                <div className="guidance-block">
                  <h3 className="guidance-block__title">
                    Approval Requirements
                  </h3>
                  <ul className="guidance-bullets">
                    {serviceRequest.approval_requirements.map((item, idx) => (
                      <li key={idx}>{formatDisplayText(item)}</li>
                    ))}
                  </ul>
                </div>
              )}

            {Array.isArray(serviceRequest.next_steps) &&
              serviceRequest.next_steps.length > 0 && (
                <div className="guidance-block">
                  <h3 className="guidance-block__title">Next Steps</h3>
                  <ol className="guidance-steps">
                    {serviceRequest.next_steps.map((step, idx) => (
                      <li key={idx}>
                        {formatDisplayText(stripLeadingStepNumber(step))}
                      </li>
                    ))}
                  </ol>
                </div>
              )}

            {serviceRequest.escalation_guidance && !followUpEscalation && (
              <p className="guidance-escalation-note">
                <strong>Escalation Guidance:</strong>{" "}
                {formatDisplayText(serviceRequest.escalation_guidance)}
              </p>
            )}
          </div>
        )}

        {!troubleshooting && !serviceRequest && answer && (
          <div className="guidance-section">
            <div className="guidance-heading-row">
              <Info size={15} aria-hidden="true" />
              <h2 className="guidance-heading">{dynamicHeading}</h2>
            </div>

            {!escalation ? (
              <p className="message-bubble__text">{formatDisplayText(answer)}</p>
            ) : (
              <p className="guidance-summary">
                {feedback?.confirmation_message
                  ? formatDisplayText(feedback.confirmation_message)
                  : retrieval && !retrieval.sufficient_knowledge_found
                    ? formatDisplayText(retrieval.answer)
                    : "Your request has been reviewed for IT Support assistance."}
              </p>
            )}
          </div>
        )}

        {followUpEscalation && (
          <EscalationCard escalation={followUpEscalation} />
        )}

        {!followUpEscalation && escalationRecommended && (
          <div className="escalation-hint-banner">
            <ShieldAlert size={15} aria-hidden="true" />
            <span>
              Escalation to IT Support is recommended if you need further help.
            </span>
          </div>
        )}

        {showEscalationButton && (
          <div className="escalation-action-row">
            <button
              type="button"
              className="escalate-btn"
              disabled={isEscalationSubmitting || isFeedbackSubmitting}
              onClick={() => onRequestEscalation(message.id)}
            >
              {isEscalationSubmitting ? (
                <>
                  <Loader2 size={14} className="spin-icon" aria-hidden="true" />
                  <span>Requesting Human Escalation...</span>
                </>
              ) : (
                <>
                  <Headphones size={14} aria-hidden="true" />
                  <span>Request Human Escalation</span>
                </>
              )}
            </button>

            {escalationState.status === "error" && escalationState.errorMessage && (
              <p className="feedback-box__error" role="alert">
                {escalationState.errorMessage}
              </p>
            )}
          </div>
        )}

        {(needsFeedback || feedbackState.status === "submitted") && (
          <FeedbackForm
            messageId={message.id}
            feedbackState={feedbackState}
            isEscalated={Boolean(escalationState.response?.escalation)}
            isBusy={isEscalationSubmitting}
            onSubmitFeedback={onSubmitFeedback}
          />
        )}
      </div>
    </article>
  );
}

function MessageList({
  messages,
  isLoading = false,
  endRef,
  onSubmitFeedback,
  onRequestEscalation,
}) {
  return (
    <div
      className="message-list"
      role="log"
      aria-live="polite"
      aria-label="Conversation messages"
    >
      {messages.map((message) => {
        if (message.role === "notice") {
          return (
            <div key={message.id} className="notice-banner" role="status">
              <Info size={16} aria-hidden="true" />
              <span>{message.content}</span>
            </div>
          );
        }

        if (message.role === "error") {
          return (
            <div key={message.id} className="error-banner" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <div>
                <strong>{message.title || "Unable to process request"}</strong>
                <p className="error-banner__text">{message.content}</p>
              </div>
            </div>
          );
        }

        if (message.role === "assistant") {
          return (
            <AssistantMessageCard
              key={message.id}
              message={message}
              onSubmitFeedback={onSubmitFeedback}
              onRequestEscalation={onRequestEscalation}
            />
          );
        }

        return (
          <article key={message.id} className="message-row message-row--user">
            <div className="message-bubble message-bubble--user">
              <div className="message-bubble__meta">
                <span className="message-bubble__sender">You</span>
                <time className="message-bubble__time">{message.timestamp}</time>
              </div>
              <p className="message-bubble__text">{message.content}</p>
            </div>
            <div className="message-avatar message-avatar--user" aria-hidden="true">
              <User size={16} />
            </div>
          </article>
        );
      })}

      {isLoading && (
        <div className="message-row message-row--assistant" role="status" aria-live="polite">
          <div className="message-avatar message-avatar--assistant" aria-hidden="true">
            <Bot size={16} />
          </div>
          <div className="message-bubble message-bubble--assistant message-bubble--loading">
            <Loader2 size={16} className="spin-icon" aria-hidden="true" />
            <span>Finding the best IT support guidance for you...</span>
          </div>
        </div>
      )}

      <div ref={endRef} />
    </div>
  );
}

export default MessageList;
