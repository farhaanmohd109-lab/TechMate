import { useEffect, useRef, useState } from "react";
import { Menu, ShieldCheck } from "lucide-react";

import ChatInput from "./components/ChatInput";
import MessageList from "./components/MessageList";
import Sidebar from "./components/Sidebar";
import WelcomeScreen from "./components/WelcomeScreen";
import GradientASCII from "./components/GradientASCII";

import {
  RECENT_CONVERSATIONS,
  SUGGESTED_QUERIES,
} from "./constants/chatData";

import {
  CHAT_API_CONFIG,
  classifyQuery,
} from "./services/chatService";

import "./App.css";

function formatCurrentTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function createMessageId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function App() {
  const [animationKey, setAnimationKey] = useState(0);
  const [messages, setMessages] = useState([]);
  const [draftInput, setDraftInput] = useState("");
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isInputDisabled] = useState(false);

  const inputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const isSubmittingRef = useRef(false);
  const abortControllerRef = useRef(null);
  
  useEffect(() => {
  const interval = setInterval(() => {
    setAnimationKey(prev => prev + 1);
  }, 20000);

  return () => clearInterval(interval);
}, []);
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, isLoading]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const cancelInFlightRequest = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    isSubmittingRef.current = false;
    setIsLoading(false);
  };

  const handleNewChat = () => {
    cancelInFlightRequest();
    setActiveConversationId(null);
    setMessages([]);
    setDraftInput("");
    setIsSidebarOpen(false);

    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleSelectConversation = (conversationId) => {
    cancelInFlightRequest();

    const selected = RECENT_CONVERSATIONS.find(
      (item) => item.id === conversationId
    );

    setActiveConversationId(conversationId);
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

    if (
      !trimmed ||
      isSubmittingRef.current ||
      isLoading ||
      isInputDisabled
    ) {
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
      const classification = await classifyQuery(trimmed, {
        signal: controller.signal,
      });

      if (controller.signal.aborted) {
        return;
      }

      const assistantMessage = {
        id: createMessageId("assistant"),
        role: "assistant",
        classification,
        timestamp: formatCurrentTime(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      if (error?.name === "AbortError") {
        return;
      }

      const errorMessage = {
        id: createMessageId("error"),
        role: "error",
        content:
          error?.message ||
          "Unable to classify your request right now. Please try again.",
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

  const activeConversation = RECENT_CONVERSATIONS.find(
    (item) => item.id === activeConversationId
  );

  return (
    <div className="app-layout">

      {/* Full Application Gradient ASCII Background */}
      <div className="ascii-background" aria-hidden="true">
        <GradientASCII
  key={`ascii-${animationKey}`}
          shape="horizon"
          characters=" =+xX0S8#@"
          cellSize={18}
          density={0.8}
          glyphOpacity={0.85}
          glow={0.2}
          depthOfField={0}
          flicker={0.2}
          softness={0.5}
          scale={1}
          flow={0.5}
          speed={1}
          gradientOpacity={0.9}
          grain={0.08}
          mouseInteraction={true}
          scrambleRadius={0.1}
          clickEffect="wave"
          intro={true}
          lightMode={false}
          dpr={1}
        />
      </div>

      {/* Transparent Sidebar */}
      <Sidebar
        conversations={RECENT_CONVERSATIONS}
        activeConversationId={activeConversationId}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() =>
          setIsSidebarCollapsed((prev) => !prev)
        }
      />

      {/* Main Panel */}
      <div className="main-panel">

        {/* Top Header */}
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
                {activeConversation
                  ? activeConversation.title
                  : "New Support Chat"}
              </span>

              <span className="top-bar__subtitle">
                IntelliDesk AI Assistant
              </span>
            </div>
          </div>

          <div
            className="status-pill"
            title={`Classification API: ${CHAT_API_CONFIG.classifyEndpoint}`}
          >
            <ShieldCheck size={14} aria-hidden="true" />
            <span>Multi Agent AI</span>
          </div>
        </header>

        {/* Chat Workspace */}
        <main className="chat-workspace">

          {/* Welcome Screen or Messages */}
          <div className="chat-scroll-area">
            {messages.length === 0 ? (
              <WelcomeScreen
  animationKey={animationKey}
  suggestedQueries={SUGGESTED_QUERIES}
  onSelectQuery={handleSelectSuggestedQuery}
/>
            ) : (
              <MessageList
                messages={messages}
                isLoading={isLoading}
                endRef={messagesEndRef}
              />
            )}
          </div>

          {/* Chat Input with Border Glow */}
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