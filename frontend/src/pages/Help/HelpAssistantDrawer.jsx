import { useEffect, useRef, useState } from "react";
import { ArrowRight, Bot, SendHorizontal, Sparkles, X } from "lucide-react";
import { Link } from "react-router-dom";
import { buildAssistantReply } from "../../data/patient-guides.fallback.js";

const SUGGESTIONS = [
  "Làm sao để đặt lịch khám?",
  "Thanh toán VNPAY xong chưa đổi trạng thái?",
  "Tôi muốn vào phòng tư vấn video",
  "Đặt lịch cho người thân thế nào?",
];

function HelpAssistantDrawer({ open, onClose, guides }) {
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "assistant",
      text: "Xin chào! Mình là MediUTE AI. Hãy hỏi về cách đặt lịch, thanh toán VNPAY, tư vấn trực tuyến, hồ sơ sức khỏe hoặc đánh giá bác sĩ — mình sẽ trả lời theo kho 8 bài hướng dẫn và gắn liên kết đọc chi tiết.",
      matches: [],
    },
  ]);
  const [input, setInput] = useState("");
  const inputRef = useRef(null);
  const bodyRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [messages, open]);

  if (!open) return null;

  const submitQuestion = (rawText) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    const reply = buildAssistantReply(guides, trimmed);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: trimmed, matches: [] },
      {
        id: `a-${Date.now() + 1}`,
        role: "assistant",
        text: reply.text,
        matches: reply.matches,
      },
    ]);
    setInput("");
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    submitQuestion(input);
  };

  return (
    <div className="hc-drawer-backdrop" role="presentation" onClick={onClose}>
      <section
        className="hc-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Trợ lý MediUTE AI"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="hc-drawer__header">
          <div className="hc-drawer__identity">
            <span className="hc-drawer__avatar" aria-hidden="true">
              <Bot size={20} />
            </span>
            <div>
              <h2>MediUTE AI</h2>
              <p>Hỗ trợ dựa trên 8 bài hướng dẫn bệnh nhân</p>
            </div>
          </div>
          <button
            type="button"
            className="hc-icon-btn"
            onClick={onClose}
            aria-label="Đóng cửa sổ trợ lý"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="hc-drawer__body" ref={bodyRef}>
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`hc-msg ${msg.role === "user" ? "hc-msg--user" : "hc-msg--bot"}`}
            >
              <p>{msg.text}</p>
              {msg.matches?.length > 0 && (
                <div className="hc-msg__links">
                  {msg.matches.map((match) => (
                    <Link
                      key={match.id}
                      to={`/help/${match.id}`}
                      onClick={onClose}
                      className="hc-msg__link"
                    >
                      <span>
                        <small>{match.category}</small>
                        <strong>{match.title}</strong>
                      </span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}

          {messages.length <= 1 && (
            <div className="hc-drawer__suggestions">
              <span>
                <Sparkles size={13} aria-hidden="true" />
                Gợi ý câu hỏi nhanh
              </span>
              <div className="hc-drawer__chips">
                {SUGGESTIONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => submitQuestion(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <form className="hc-drawer__form" onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Nhập câu hỏi về cách sử dụng MediUTE..."
            aria-label="Nhập câu hỏi cho MediUTE AI"
          />
          <button
            type="submit"
            className="hc-drawer__send"
            disabled={!input.trim()}
            aria-label="Gửi câu hỏi"
          >
            <SendHorizontal size={17} aria-hidden="true" />
          </button>
        </form>
      </section>
    </div>
  );
}

export default HelpAssistantDrawer;
