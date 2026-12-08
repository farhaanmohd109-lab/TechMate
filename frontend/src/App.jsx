import { useEffect, useRef, useState } from "react";
import { Menu, ShieldCheck } from "lucide-react";
import ChatInput from "./components/ChatInput";
import MessageList from "./components/MessageList";
import Sidebar from "./components/Sidebar";
import WelcomeScreen from "./components/WelcomeScreen";
import { RECENT_CONVERSATIONS, SUGGESTED_QUERIES } from "./constants/chatData";
import { sendAssistantRequest } from "./services/chatService";
import "./App.css";

function formatCurrentTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function createMessageId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function extractAttemptedSteps(assistantData) {
  if (!assistantData) {
    return [];
  }
  if (Array.isArray(assistantData.troubleshooting?.steps)) {
    return assistantData.troubleshooting.steps;
  }
  if (Array.isArray(assistantData.service_request?.next_steps)) {
    return assistantData.service_request.next_steps;
  }
  return [];
}

function App() {
  const [messages, setMessages] = useState([]);
  const [draftInput, setDraftInput] = useState("");
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [backendConversationId, setBackendConversationId] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isInputDisabled] = useState(false);

  const inputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const isSubmittingRef = useRef(false);
  const abortControllerRef = useRef(null);
  const followUpAbortControllersRef = useRef(new Set());
  const activeFollowUpIdsRef = useRef(new Set());

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      followUpAbortControllersRef.current.forEach((ctrl) => ctrl.abort());
      followUpAbortControllersRef.current.clear();
    };
  }, []);

  const cancelInFlightRequest = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    followUpAbortControllersRef.current.forEach((ctrl) => ctrl.abort());
    followUpAbortControllersRef.current.clear();
    activeFollowUpIdsRef.current.clear();
    isSubmittingRef.current = false;
    setIsLoading(false);
  };

  const handleNewChat = () => {
    cancelInFlightRequest();
    setActiveConversationId(null);
    setBackendConversationId(null);
    setMessages([]);
    setDraftInput("");
    setIsSidebarOpen(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleSelectConversation = (conversationId) => {
    cancelInFlightRequest();
    const selected = RECENT_CONVERSATIONS.find((item) => item.id === conversationId);
    setActiveConversationId(conversationId);
    setBackendConversationId(null);
    setIsSidebarOpen(false);
    if (selected) {
      setMessages([
        {
          id: createMessageId(`notice-${conversationId}`),
          role: "notice",
          content: `Selected "${selected.title}" (UI preview only — saved conversation history will load in a future stage).`,
        },
      ]);
    }
  };

  const handleSelectSuggestedQuery = (query) => {
    setDraftInput(query);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleSendMessage = async () => {
    const trimmed = draftInput.trim();
    if (!trimmed || isSubmittingRef.current || isLoading || isInputDisabled) {
      return;
    }

    isSubmittingRef.current = true;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const userMessage = {
      id: createMessageId("user"),
      role: "user",
      content: trimmed,
      timestamp: formatCurrentTime(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setDraftInput("");
    setIsLoading(true);

    try {
      const assistantData = await sendAssistantRequest(
        {
          query: trimmed,
          conversation_id: backendConversationId,
          create_ticket: true,
        },
        {
          signal: controller.signal,
        }
      );

      if (controller.signal.aborted) {
        return;
      }

      if (assistantData.conversation_id !== null) {
        setBackendConversationId(assistantData.conversation_id);
      }

      const assistantMessage = {
        id: createMessageId("assistant"),
        role: "assistant",
        timestamp: formatCurrentTime(),
        originalQuery: trimmed,
        assistantData,
        feedbackState: { status: "idle" },
        escalationState: { status: "idle" },
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      if (error?.name === "AbortError") {
        return;
      }

      const errorMessage = {
        id: createMessageId("error"),
        role: "error",
        title: "Unable to process request",
        content:
          error?.message ||
          "Unable to reach the IntelliDesk AI assistant right now. Please try again.",
      };

      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        isSubmittingRef.current = false;
        setIsLoading(false);
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    }
  };

  const updateMessageById = (messageId, updater) => {
    setMessages((prev) =>
      prev.map((msg) => (msg.id === messageId ? updater(msg) : msg))
    );
  };

  const handleSubmitFeedback = async (messageId, feedbackPayload) => {
    if (activeFollowUpIdsRef.current.has(messageId)) {
      return;
    }

    const targetMessage = messages.find((msg) => msg.id === messageId);
    if (
      !targetMessage ||
      targetMessage.role !== "assistant" ||
      targetMessage.feedbackState?.status === "submitted" ||
      targetMessage.escalationState?.response?.escalation
    ) {
      return;
    }

    activeFollowUpIdsRef.current.add(messageId);
    const controller = new AbortController();
    followUpAbortControllersRef.current.add(controller);

    updateMessageById(messageId, (msg) => ({
      ...msg,
      feedbackState: { status: "submitting" },
    }));

    try {
      const response = await sendAssistantRequest(
        {
          query: targetMessage.originalQuery || null,
          conversation_id:
            targetMessage.assistantData?.conversation_id ?? backendConversationId,
          feedback: feedbackPayload,
          attempted_steps: extractAttemptedSteps(targetMessage.assistantData),
          create_ticket: true,
        },
        { signal: controller.signal }
      );

      if (controller.signal.aborted) {
        return;
      }

      if (response.conversation_id !== null) {
        setBackendConversationId(response.conversation_id);
      }

      updateMessageById(messageId, (msg) => ({
        ...msg,
        feedbackState: {
          status: "submitted",
          response,
        },
      }));
    } catch (error) {
      if (error?.name === "AbortError") {
        return;
      }

      updateMessageById(messageId, (msg) => ({
        ...msg,
        feedbackState: {
          status: "error",
          errorMessage:
            error?.message || "Unable to submit feedback right now. Please try again.",
        },
      }));
    } finally {
      followUpAbortControllersRef.current.delete(controller);
      activeFollowUpIdsRef.current.delete(messageId);
    }
  };

  const handleRequestEscalation = async (messageId) => {
    if (activeFollowUpIdsRef.current.has(messageId)) {
      return;
    }

    const targetMessage = messages.find((msg) => msg.id === messageId);
    if (
      !targetMessage ||
      targetMessage.role !== "assistant" ||
      targetMessage.assistantData?.escalation ||
      targetMessage.feedbackState?.response?.escalation ||
      targetMessage.escalationState?.status === "submitted"
    ) {
      return;
    }

    activeFollowUpIdsRef.current.add(messageId);
    const controller = new AbortController();
    followUpAbortControllersRef.current.add(controller);

    updateMessageById(messageId, (msg) => ({
      ...msg,
      escalationState: { status: "submitting" },
    }));

    try {
      const response = await sendAssistantRequest(
        {
          query: targetMessage.originalQuery || null,
          conversation_id:
            targetMessage.assistantData?.conversation_id ?? backendConversationId,
          user_requested_human: true,
          attempted_steps: extractAttemptedSteps(targetMessage.assistantData),
          create_ticket: true,
        },
        { signal: controller.signal }
      );

      if (controller.signal.aborted) {
        return;
      }

      if (response.conversation_id !== null) {
        setBackendConversationId(response.conversation_id);
      }

      updateMessageById(messageId, (msg) => ({
        ...msg,
        escalationState: {
          status: "submitted",
          response,
        },
      }));
    } catch (error) {
      if (error?.name === "AbortError") {
        return;
      }

      updateMessageById(messageId, (msg) => ({
        ...msg,
        escalationState: {
          status: "error",
          errorMessage:
            error?.message ||
            "Unable to request human escalation right now. Please try again.",
        },
      }));
    } finally {
      followUpAbortControllersRef.current.delete(controller);
      activeFollowUpIdsRef.current.delete(messageId);
    }
  };

  const activeConversation = RECENT_CONVERSATIONS.find(
    (item) => item.id === activeConversationId
  );

  return (
    <div className="app-layout">
      <Sidebar
        conversations={RECENT_CONVERSATIONS}
        activeConversationId={activeConversationId}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <div className="main-panel">
        <header className="top-bar">
          <div className="top-bar__left">
            <button
              type="button"
              className="menu-toggle-btn"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <div className="top-bar__title-group">
              <span className="top-bar__title">
                {activeConversation ? activeConversation.title : "New Support Chat"}
              </span>
              <span className="top-bar__subtitle">IntelliDesk AI Assistant</span>
            </div>
          </div>

          <div
            className="status-pill"
            title="IntelliDesk AI IT Support"
          >
            <ShieldCheck size={14} aria-hidden="true" />
            <span>IT Support Online</span>
          </div>
        </header>

        <main className="chat-workspace">
          <div className="chat-scroll-area">
            {messages.length === 0 ? (
              <WelcomeScreen
                suggestedQueries={SUGGESTED_QUERIES}
                onSelectQuery={handleSelectSuggestedQuery}
              />
            ) : (
              <MessageList
                messages={messages}
                isLoading={isLoading}
                endRef={messagesEndRef}
                onSubmitFeedback={handleSubmitFeedback}
                onRequestEscalation={handleRequestEscalation}
              />
            )}
          </div>

          <div className="chat-composer-shell">
            <ChatInput
              value={draftInput}
              onChange={setDraftInput}
              onSubmit={handleSendMessage}
              inputRef={inputRef}
              isLoading={isLoading}
              disabled={isInputDisabled}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
