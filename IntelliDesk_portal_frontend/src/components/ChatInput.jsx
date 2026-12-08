import {
  Loader2,
  ArrowUp,
  Paperclip,
  Search,
  Globe,
  AudioLines,
} from "lucide-react";

import BorderGlow from "./BorderGlow";

function ChatInput({
  value,
  onChange,
  onSubmit,
  inputRef,
  isLoading = false,
  disabled = false,
  placeholder = "Ask anything...",
}) {
  const isFormDisabled = disabled || isLoading;
  const canSubmit = !isFormDisabled && value.trim().length > 0;

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();

      if (canSubmit) {
        onSubmit();
      }
    }
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();

    if (canSubmit) {
      onSubmit();
    }
  };

  return (
    <form
      className="chat-input-area"
      onSubmit={handleFormSubmit}
      aria-busy={isLoading}
    >
      <BorderGlow
        className="chat-border-glow"
        backgroundColor="#142450"
        borderRadius={28}
        glowColor="195 100 75"
        glowIntensity={2}
        glowRadius={35}
        fillOpacity={0.15}
        animated={true}
      >
        <div className="chat-input-box glass-composer">

          <label
            htmlFor="chat-message-input"
            className="sr-only"
          >
            IT help desk message
          </label>

          <textarea
            ref={inputRef}
            id="chat-message-input"
            className="chat-input-box__textarea"
            rows={2}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              disabled
                ? "Chat input is currently disabled"
                : placeholder
            }
            disabled={isFormDisabled}
          />

          <div className="composer-toolbar">

            <div className="composer-tools">

              <button
                type="button"
                className="composer-icon-btn"
                title="Attachments — coming soon"
                aria-label="Attach file"
                disabled
              >
                <Paperclip size={19} />
              </button>

              <button
                type="button"
                className="composer-pill-btn"
                title="Deep Search — coming soon"
                disabled
              >
                <Search size={18} />
                <span>Deep Search</span>
              </button>

              <button
                type="button"
                className="composer-pill-btn"
                title="Search — coming soon"
                disabled
              >
                <Globe size={18} />
                <span>Search</span>
              </button>

            </div>

            <div className="composer-actions">

              <button
                type="button"
                className="composer-icon-btn"
                title="Voice input — coming soon"
                aria-label="Voice input"
                disabled
              >
                <AudioLines size={20} />
              </button>

              <button
                type="submit"
                className="composer-send-btn"
                disabled={!canSubmit}
                aria-label={
                  isLoading ? "Sending message" : "Send message"
                }
              >
                {isLoading ? (
                  <Loader2 size={22} className="spin-icon" />
                ) : (
                  <ArrowUp size={24} strokeWidth={2.5} />
                )}
              </button>

            </div>
          </div>
        </div>
      </BorderGlow>
    </form>
  );
}

export default ChatInput;