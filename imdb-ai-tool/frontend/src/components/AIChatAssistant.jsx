import { useState, useRef, useEffect } from "react";
import { MessageSquare, X, Send, Sparkles, ChevronDown } from "lucide-react";
import { chatWithAI } from "../services/api";

const QUICK = [
  "What does confidence score mean?",
  "Which fields are optional?",
  "How do I fix a barcode error?",
  "Tips to improve extraction accuracy?",
];

export default function AIChatAssistant({ currentTab, metrics, currentProduct }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hi! I'm your IMDB AI assistant. Ask me about fields, confidence scores, catalog management, or how to improve your extraction results.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [messages, open]);

  const send = async (text = input) => {
    const msg = text.trim();
    if (!msg || loading) return;
    setMessages((m) => [...m, { role: "user", text: msg }]);
    setInput("");
    setLoading(true);
    try {
      const res = await chatWithAI({
        message: msg,
        context: { tab: currentTab, metrics, current_product: currentProduct },
      });
      setMessages((m) => [...m, { role: "assistant", text: res.data.response }]);
    } catch {
      setMessages((m) => [
        ...m,
        { role: "assistant", text: "Sorry, I couldn't reach the AI service right now. Make sure the backend is running." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const showQuick = messages.length === 1 && !loading;

  return (
    <div
      style={{
        position: "fixed", bottom: 24, right: 24, zIndex: 50,
        display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 12,
      }}
    >
      {/* Chat panel */}
      {open && (
        <div
          className="slide-up"
          style={{
            width: 340, borderRadius: 18, overflow: "hidden",
            display: "flex", flexDirection: "column",
            background: "rgba(10,13,28,0.97)",
            border: "1px solid rgba(99,102,241,0.32)",
            backdropFilter: "blur(22px)",
            WebkitBackdropFilter: "blur(22px)",
            boxShadow: "0 0 60px rgba(99,102,241,0.22), 0 20px 60px rgba(0,0,0,0.65)",
            height: 440,
          }}
        >
          {/* Header */}
          <div
            style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: "12px 14px",
              background: "rgba(99,102,241,0.12)",
              borderBottom: "1px solid rgba(99,102,241,0.18)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Sparkles size={15} color="#818cf8" />
              <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "#e2e8f0" }}>
                IMDB AI Assistant
              </span>
              <span
                style={{
                  width: 7, height: 7, borderRadius: "50%",
                  background: "#34d399",
                  boxShadow: "0 0 6px #34d399",
                }}
              />
            </div>
            <button
              onClick={() => setOpen(false)}
              style={{
                padding: 4, borderRadius: 7, border: "none", cursor: "pointer",
                background: "transparent", color: "#64748b",
                transition: "all 0.15s",
              }}
              onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.1)"; e.currentTarget.style.color = "#e2e8f0"; }}
              onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#64748b"; }}
            >
              <X size={14} />
            </button>
          </div>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: "auto", padding: "12px 14px", display: "flex", flexDirection: "column", gap: 10 }}>
            {messages.map((m, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  justifyContent: m.role === "user" ? "flex-end" : "flex-start",
                }}
              >
                <div
                  style={{
                    maxWidth: "86%",
                    padding: "9px 13px",
                    borderRadius: m.role === "user" ? "14px 14px 3px 14px" : "14px 14px 14px 3px",
                    fontSize: "0.8rem",
                    lineHeight: 1.55,
                    ...(m.role === "user"
                      ? {
                          background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                          color: "#fff",
                          boxShadow: "0 2px 12px rgba(99,102,241,0.3)",
                        }
                      : {
                          background: "rgba(255,255,255,0.07)",
                          border: "1px solid rgba(255,255,255,0.08)",
                          color: "#cbd5e1",
                        }),
                  }}
                >
                  {m.text}
                </div>
              </div>
            ))}

            {/* Typing indicator */}
            {loading && (
              <div style={{ display: "flex", justifyContent: "flex-start" }}>
                <div
                  style={{
                    padding: "10px 14px", borderRadius: "14px 14px 14px 3px",
                    background: "rgba(255,255,255,0.07)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    display: "flex", gap: 5, alignItems: "center",
                  }}
                >
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="dot-bounce"
                      style={{
                        width: 6, height: 6, borderRadius: "50%",
                        background: "#818cf8", display: "block",
                        animationDelay: `${i * 0.18}s`,
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Quick prompts */}
          {showQuick && (
            <div
              style={{
                padding: "0 12px 10px",
                display: "flex", flexWrap: "wrap", gap: 6,
              }}
            >
              {QUICK.map((p) => (
                <button
                  key={p}
                  onClick={() => send(p)}
                  style={{
                    fontSize: "0.7rem", padding: "4px 10px", borderRadius: 99,
                    background: "rgba(99,102,241,0.14)", color: "#a5b4fc",
                    border: "1px solid rgba(99,102,241,0.25)", cursor: "pointer",
                    transition: "all 0.15s",
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = "rgba(99,102,241,0.28)"; }}
                  onMouseLeave={e => { e.currentTarget.style.background = "rgba(99,102,241,0.14)"; }}
                >
                  {p}
                </button>
              ))}
            </div>
          )}

          {/* Input bar */}
          <div style={{ padding: "10px 12px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
            <div
              style={{
                display: "flex", alignItems: "center", gap: 8,
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: 12, overflow: "hidden",
                transition: "border-color 0.18s",
              }}
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send()}
                placeholder="Ask anything…"
                style={{
                  flex: 1, background: "transparent",
                  padding: "10px 12px", fontSize: "0.8rem",
                  color: "#e2e8f0", outline: "none", border: "none",
                }}
              />
              <button
                onClick={() => send()}
                disabled={!input.trim() || loading}
                style={{
                  marginRight: 6, padding: 7, borderRadius: 8,
                  border: "none", cursor: input.trim() ? "pointer" : "not-allowed",
                  background: input.trim() ? "linear-gradient(135deg, #6366f1, #8b5cf6)" : "rgba(255,255,255,0.06)",
                  opacity: !input.trim() || loading ? 0.4 : 1,
                  transition: "all 0.18s", display: "flex",
                }}
              >
                <Send size={14} color="#fff" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toggle button */}
      <button
        onClick={() => setOpen((o) => !o)}
        style={{
          width: 52, height: 52, borderRadius: 15,
          display: "flex", alignItems: "center", justifyContent: "center",
          border: "1px solid rgba(99,102,241,0.4)", cursor: "pointer",
          background: open ? "rgba(99,102,241,0.25)" : "linear-gradient(135deg, #6366f1, #8b5cf6)",
          boxShadow: "0 0 28px rgba(99,102,241,0.5), 0 8px 24px rgba(0,0,0,0.45)",
          transition: "all 0.2s", position: "relative",
        }}
        onMouseEnter={e => { e.currentTarget.style.boxShadow = "0 0 40px rgba(99,102,241,0.7), 0 8px 28px rgba(0,0,0,0.5)"; e.currentTarget.style.transform = "scale(1.05)"; }}
        onMouseLeave={e => { e.currentTarget.style.boxShadow = "0 0 28px rgba(99,102,241,0.5), 0 8px 24px rgba(0,0,0,0.45)"; e.currentTarget.style.transform = "scale(1)"; }}
      >
        {open ? <ChevronDown size={19} color="#fff" /> : <MessageSquare size={21} color="#fff" />}
        {!open && (
          <span
            style={{
              position: "absolute", top: -4, right: -4,
              width: 16, height: 16, borderRadius: "50%",
              background: "#34d399", border: "2px solid #070b1a",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "0.5rem", fontWeight: 800, color: "#064e3b",
              boxShadow: "0 0 8px #34d399",
            }}
          >
            AI
          </span>
        )}
      </button>
    </div>
  );
}
