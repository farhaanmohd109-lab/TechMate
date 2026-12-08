import {
  Bot,
  Clock,
  Headphones,
  MessageSquare,
  PhoneCall,
  Plus,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";

import NeonLogo from "./NeonLogo";
import { EMPLOYEE_SUPPORT_INFO } from "../constants/chatData";

function Sidebar({
  conversations,
  activeConversationId,
  onNewChat,
  onSelectConversation,
  isOpen,
  onClose,
  isCollapsed,
  onToggleCollapse,
}) {
  return (
    <>
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${isOpen ? "sidebar--open" : ""} ${
          isCollapsed ? "sidebar--collapsed" : ""
        }`}
        aria-label="Help desk navigation"
      >
        <div className="sidebar__header">

          {/* Branding */}
          <div className="brand">

            {/* Icon for collapsed sidebar */}
            <div className="brand__logo collapsed-brand-icon" aria-hidden="true">
              <Bot size={20} strokeWidth={2.2} />
            </div>

            {/* React Bits Neon Logo */}
            <div className="sidebar-neon-logo" aria-label="IntelliDesk">
              <NeonLogo
                text="IntelliDesk"
                fontWeight={700}
                scale={0.85}
                baseColor="#38bdf8"
                colors={[
                  "#cffafe",
                  "#67e8f9",
                  "#22d3ee",
                  "#38bdf8",
                  "#2563eb",
                  "#1e40af"
                ]}
                heat={0.5}
                radius={1.5}
                softness={0.25}
                swell={0.1}
                idle="drift"
                speed={2}
                igniteOnClick={true}
                interactive={true}
                intro={true}
                opacity={1}
              />
            </div>
          </div>

          {/* Desktop sidebar toggle */}
          <button
            type="button"
            className="sidebar__toggle-btn"
            onClick={onToggleCollapse}
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? (
              <PanelLeftOpen size={20} />
            ) : (
              <PanelLeftClose size={20} />
            )}
          </button>

          {/* Mobile close button */}
          <button
            type="button"
            className="sidebar__close-btn"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="sidebar__actions">
          <button
            type="button"
            className="new-chat-btn"
            onClick={onNewChat}
            aria-label="New Chat"
            title="New Chat"
          >
            <Plus size={18} strokeWidth={2.2} />
            <span>New Chat</span>
          </button>
        </div>

        <div className="sidebar__section">
          <div className="sidebar__section-header">
            <span>Recent Conversations</span>
            <span className="ui-tag">Preview</span>
          </div>

          <ul className="conversation-list">
            {conversations.map((conversation) => {
              const isActive = conversation.id === activeConversationId;

              return (
                <li key={conversation.id}>
                  <button
                    type="button"
                    className={`conversation-item ${
                      isActive ? "conversation-item--active" : ""
                    }`}
                    onClick={() => onSelectConversation(conversation.id)}
                  >
                    <MessageSquare
                      size={16}
                      className="conversation-item__icon"
                      aria-hidden="true"
                    />

                    <span className="conversation-item__content">
                      <span className="conversation-item__title">
                        {conversation.title}
                      </span>

                      <span className="conversation-item__time">
                        {conversation.timestamp}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="sidebar__footer">
          <div className="support-card">
            <div className="support-card__header">
              <Headphones size={16} aria-hidden="true" />
              <span>Employee Support</span>
            </div>

            <p className="support-card__team">
              {EMPLOYEE_SUPPORT_INFO.teamName}
            </p>

            <ul className="support-card__details">
              <li>
                <Clock size={14} aria-hidden="true" />
                <span>{EMPLOYEE_SUPPORT_INFO.hours}</span>
              </li>

              <li>
                <PhoneCall size={14} aria-hidden="true" />
                <span>{EMPLOYEE_SUPPORT_INFO.urgentLine}</span>
              </li>
            </ul>
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;