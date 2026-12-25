import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Bot,
  Building2,
  CalendarDays,
  CalendarPlus,
  FileText,
  FlaskConical,
  HeartPulse,
  HelpCircle,
  History,
  MessageCircle,
  PhoneCall,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Stethoscope,
  Trash2,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { tokenStorage } from "../../../api/axios";
import aiChatService, { AI_CHAT_MAX_MESSAGE_LENGTH } from "../services/ai-chat.service";
import medicalChatService, {
  MEDICAL_CHAT_MAX_MESSAGE_LENGTH,
  createMedicalSessionId,
} from "../services/medical-chat.service";
import "./AIChatWidget.css";

const WELCOME_MESSAGE = "Xin chào! Tôi là Trợ lý MediUTE AI. Tôi có thể hỗ trợ sàng lọc triệu chứng, hướng dẫn sử dụng hệ thống, tra cứu thông tin thuộc tài khoản của bạn (lịch hẹn, bệnh án, đơn thuốc, xét nghiệm) và chuyển hướng nhanh đến đúng thao tác bạn cần.";
const WELCOME_SUGGESTIONS = [
  "Tôi muốn đặt lịch khám",
  "Xem lịch hẹn của tôi",
  "Tôi bị đau họng và sốt nhẹ từ hôm qua",
];
const SAFE_ERROR_MESSAGE = "Trợ lý AI hiện chưa thể xử lý yêu cầu. Vui lòng thử lại sau. Nếu bạn có triệu chứng nặng hoặc khẩn cấp, hãy gọi 115 ngay.";
const HIDDEN_PATHS = [
  "/login", "/register", "/forgot-password", "/verify-otp", "/reset-password", "/unauthorized",
  "/admin", "/doctor", "/staff", "/consultations", "/booking", "/payment", "/lab-booking", "/clinical-booking",
];

const RISK_META = {
  EMERGENCY: { label: "Cấp cứu — Gọi 115", className: "ai-chat-risk--emergency" },
  URGENT: { label: "Cần khám sớm hôm nay", className: "ai-chat-risk--urgent" },
  NON_URGENT: { label: "Nên đặt lịch khám", className: "ai-chat-risk--non-urgent" },
  SELF_CARE_INFORMATION: { label: "Theo dõi & chăm sóc nhẹ", className: "ai-chat-risk--self-care" },
  INSUFFICIENT_INFORMATION: { label: "Cần thêm thông tin", className: "ai-chat-risk--info" },
};

const MODE_META = {
  SYSTEM_SUPPORT: { label: "Hỗ trợ thao tác", className: "ai-chat-risk--system" },
  PERSONAL_DATA: { label: "Dữ liệu cá nhân của bạn", className: "ai-chat-risk--personal" },
  DIRECTORY: { label: "Tra cứu danh mục", className: "ai-chat-risk--directory" },
};

const SAFE_ACTION_URL_PATTERNS = [
  /^\/$/,
  /^\/doctors(?:\/\d+)?(?:\?[^\s#]*)?$/,
  /^\/clinics(?:\/\d+)?$/,
  /^\/specialties(?:\/\d+)?$/,
  /^\/articles(?:\/\d+)?$/,
  /^\/help(?:\/patient-[a-z0-9-]+-guide)?$/,
  /^\/clinical-services(?:\/\d+)?$/,
  /^\/clinical-booking$/,
  /^\/patient$/,
  /^\/patient\/appointments(?:\/\d+)?$/,
  /^\/patient\/profiles$/,
  /^\/patient\/health-record$/,
  /^\/patient\/medical-records(?:\/\d+)?$/,
  /^\/patient\/clinical$/,
  /^\/patient\/notifications$/,
  /^\/patient\/profile$/,
  /^\/login$/,
  /^\/register$/,
  /^\/forgot-password$/,
];

function isSafeActionUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return false;
  return SAFE_ACTION_URL_PATTERNS.some((pattern) => pattern.test(trimmed));
}

function getActionIcon(type) {
  const map = {
    BOOKING: CalendarPlus,
    CLINICAL_BOOKING: FlaskConical,
    CLINICAL_SERVICES: FlaskConical,
    APPOINTMENTS: CalendarDays,
    MEDICAL_RECORDS: FileText,
    CLINICAL_ORDERS: FlaskConical,
    HEALTH_RECORD: HeartPulse,
    PROFILES: Users,
    NOTIFICATIONS: Bell,
    ACCOUNT: UserCog,
    DOCTORS: Stethoscope,
    CLINICS: Building2,
    SPECIALTIES: Stethoscope,
    HELP: HelpCircle,
    AUTH: UserCog,
  };
  return map[type] || ArrowUpRight;
}

function ActionLinks({ message }) {
  const validActions = (Array.isArray(message.actions) ? message.actions : [])
    .filter((action) => action && isSafeActionUrl(action.url));

  if (validActions.length === 0 && message.approvalAction?.status === "APPROVAL_REQUIRED") {
    const bookingTarget = getBookingActionTarget(message);
    validActions.push({
      id: "legacy-booking-cta",
      type: "BOOKING",
      label: bookingTarget.label,
      url: bookingTarget.to,
    });
  }

  if (validActions.length === 0) return null;
  return (
    <div className="ai-chat-actions" aria-label="Thao tác nhanh">
      {validActions.map((action, index) => {
        const Icon = getActionIcon(action.type);
        return (
          <Link
            key={`${action.id || action.url}-${index}`}
            className={`ai-chat-booking-cta${index === 0 ? " ai-chat-booking-cta--primary" : ""}`}
            to={action.url}
          >
            <Icon size={14} aria-hidden="true" />
            <span>{action.label}</span>
            <ArrowUpRight size={13} className="ai-chat-booking-cta__arrow" aria-hidden="true" />
          </Link>
        );
      })}
    </div>
  );
}

function shouldHideWidget(pathname) {
  return HIDDEN_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

function formatTime(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

function getSourceLink(source) {
  if (!source || typeof source.id !== "string") return null;
  if (source.type === "ARTICLE" && /^article-\d+$/.test(source.id)) {
    const articleId = source.id.slice("article-".length);
    return source.url === `/articles/${articleId}` ? source.url : null;
  }
  if (source.type === "SYSTEM_GUIDE" && /^patient-[a-z0-9-]+-guide$/.test(source.id) && source.url === `/help/${source.id}`) {
    return source.url;
  }
  const routes = {
    DOCTOR: { route: "doctors", prefix: "doctors?" },
    CLINIC: { route: "clinics", prefix: "clinics?" },
    SPECIALTY: { route: "specialties", prefix: "specialt(?:y|ies)" },
  };
  const config = routes[source.type];
  const match = config ? new RegExp(`^${config.prefix}-(\\d+)$`).exec(source.id) : null;
  return match ? `/${config.route}/${match[1]}` : null;
}

function getBookingActionTarget(message) {
  const doctorSource = message.sources?.find((source) => source?.type === "DOCTOR" && getSourceLink(source));
  if (doctorSource) {
    return {
      to: getSourceLink(doctorSource),
      label: "Xem lịch & đặt khám bác sĩ",
    };
  }
  return {
    to: "/doctors",
    label: "Chọn bác sĩ để đặt lịch",
  };
}

function renderInlineMarkdown(text, keyPrefix) {
  const withoutLinks = text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  const tokens = withoutLinks.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).filter(Boolean);
  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`;
    if (token.startsWith("**") && token.endsWith("**")) return <strong key={key}>{token.slice(2, -2)}</strong>;
    if (token.startsWith("*") && token.endsWith("*")) return <em key={key}>{token.slice(1, -1)}</em>;
    if (token.startsWith("`") && token.endsWith("`")) return <code key={key}>{token.slice(1, -1)}</code>;
    return token;
  });
}

function SafeMarkdown({ text }) {
  const blocks = String(text || "").split(/\n\s*\n/).filter(Boolean);
  return blocks.map((block, blockIndex) => {
    const lines = block.split("\n");
    if (lines.every((line) => /^\s*[-*]\s+/.test(line))) {
      return (
        <ul key={`block-${blockIndex}`}>
          {lines.map((line, lineIndex) => (
            <li key={`item-${lineIndex}`}>{renderInlineMarkdown(line.replace(/^\s*[-*]\s+/, ""), `list-${blockIndex}-${lineIndex}`)}</li>
          ))}
        </ul>
      );
    }
    if (/^#{1,3}\s+/.test(lines[0])) {
      return <p className="ai-chat-message__heading" key={`block-${blockIndex}`}>{renderInlineMarkdown(lines[0].replace(/^#{1,3}\s+/, ""), `heading-${blockIndex}`)}</p>;
    }
    return (
      <p key={`block-${blockIndex}`}>
        {lines.map((line, lineIndex) => (
          <span key={`line-${lineIndex}`}>
            {lineIndex > 0 ? <br /> : null}
            {renderInlineMarkdown(line, `text-${blockIndex}-${lineIndex}`)}
          </span>
        ))}
      </p>
    );
  });
}

function sourceTypeLabel(type) {
  return { DOCTOR: "Bác sĩ", CLINIC: "Phòng khám", SPECIALTY: "Chuyên khoa", ARTICLE: "Bài viết MediUTE", SYSTEM_GUIDE: "Hướng dẫn sử dụng" }[type] || "Nguồn MediUTE";
}

function SourceList({ sources }) {
  if (!sources?.length) return null;
  return (
    <div className="ai-chat-sources">
      <span className="ai-chat-sources__label">Nguồn tham khảo</span>
      <div className="ai-chat-sources__items">
        {sources.map((source) => {
          const href = getSourceLink(source);
          const contents = (
            <>
              <span className="ai-chat-source__type">{sourceTypeLabel(source.type)}</span>
              <span className="ai-chat-source__title">{source.title || source.id}</span>
            </>
          );
          return href ? (
            <Link className="ai-chat-source" to={href} key={source.id}>
              {contents}<span className="ai-chat-source__action">Xem chi tiết</span>
            </Link>
          ) : (
            <div className="ai-chat-source" key={source.id}>{contents}</div>
          );
        })}
      </div>
    </div>
  );
}

function makeWelcomeMessage() {
  return {
    id: "welcome",
    role: "assistant",
    text: WELCOME_MESSAGE,
    suggestions: WELCOME_SUGGESTIONS,
    timestamp: new Date().toISOString(),
  };
}

function AIChatWidget() {
  const { pathname } = useLocation();
  const isAuthenticated = Boolean(tokenStorage.getAccessToken());
  const maxMessageLength = isAuthenticated ? MEDICAL_CHAT_MAX_MESSAGE_LENGTH : AI_CHAT_MAX_MESSAGE_LENGTH;

  const [isOpen, setIsOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [sessionId, setSessionId] = useState(() => createMedicalSessionId());
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [messages, setMessages] = useState(() => [makeWelcomeMessage()]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const inputRef = useRef(null);
  const messageAreaRef = useRef(null);
  const lastMessageRef = useRef(null);
  const bottomRef = useRef(null);
  const shouldStickToBottomRef = useRef(true);
  const loadingRef = useRef(false);

  const loadConversations = useCallback(async () => {
    if (!isAuthenticated) return;
    setHistoryLoading(true);
    try {
      const items = await medicalChatService.listConversations(20);
      setConversations(items);
    } catch {
      setConversations([]);
    } finally {
      setHistoryLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  function toggleHistory() {
    setShowHistory((current) => {
      const next = !current;
      if (next && isAuthenticated) {
        loadConversations();
      }
      return next;
    });
  }

  useEffect(() => {
    if (!isOpen || !shouldStickToBottomRef.current) return;
    const latestMessage = messages[messages.length - 1];
    if (!isLoading && latestMessage?.role === "assistant" && latestMessage.id !== "welcome" && lastMessageRef.current) {
      lastMessageRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [isOpen, messages, isLoading]);

  useEffect(() => {
    if (!isOpen) return undefined;
    function onKeyDown(event) {
      if (event.key === "Escape") {
        if (showHistory) setShowHistory(false);
        else setIsOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, showHistory]);

  function startNewConversation() {
    setSessionId(createMedicalSessionId());
    setActiveConversationId(null);
    setMessages([makeWelcomeMessage()]);
    setShowHistory(false);
    setInput("");
    shouldStickToBottomRef.current = true;
    inputRef.current?.focus();
  }

  async function openConversation(conversationId) {
    if (!isAuthenticated) return;
    try {
      const detail = await medicalChatService.getConversation(conversationId);
      setSessionId(detail.session_id);
      setActiveConversationId(detail.id);
      const mapped = (detail.messages || []).map((m) => ({
        id: m.id,
        role: m.role === "USER" ? "user" : "assistant",
        text: m.content,
        intent: m.intent,
        mode: m.metadata?.mode || "MEDICAL_TRIAGE",
        riskLevel: m.risk_level,
        sources: m.metadata?.sources || [],
        actions: m.metadata?.actions || [],
        followupQuestions: m.metadata?.followupQuestions || [],
        recommendedSpecialty: m.metadata?.recommendedSpecialty || null,
        approvalAction: m.metadata?.approvalAction || null,
        disclaimer: m.metadata?.disclaimer || null,
        isEmergency: m.intent === "EMERGENCY" || m.risk_level === "EMERGENCY",
        timestamp: m.created_at,
      }));
      setMessages(mapped.length ? mapped : [makeWelcomeMessage()]);
      setShowHistory(false);
      shouldStickToBottomRef.current = true;
    } catch {
      // Keep current chat visible if loading fails.
    }
  }

  async function removeConversation(event, conversationId) {
    event.stopPropagation();
    try {
      await medicalChatService.deleteConversation(conversationId);
      setConversations((current) => current.filter((c) => c.id !== conversationId));
      if (activeConversationId === conversationId) {
        startNewConversation();
      }
    } catch {
      // Ignore delete error gracefully without exposing internals.
    }
  }

  async function requestAnswer(question, retryMessageId = null) {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setIsLoading(true);
    if (retryMessageId) {
      setMessages((current) => current.filter((message) => message.id !== retryMessageId));
    }

    try {
      if (isAuthenticated) {
        const response = await medicalChatService.sendMessage({
          sessionId,
          message: question,
        });
        if (response.conversationId) setActiveConversationId(response.conversationId);
        if (response.sessionId) setSessionId(response.sessionId);

        setMessages((current) => [...current, {
          id: response.requestId || `assistant-${Date.now()}`,
          role: "assistant",
          text: response.message,
          intent: response.intent,
          mode: response.mode || "MEDICAL_TRIAGE",
          riskLevel: response.riskLevel,
          isEmergency: response.intent === "EMERGENCY" || response.riskLevel === "EMERGENCY",
          sources: response.sources,
          actions: response.actions || [],
          followupQuestions: response.followupQuestions,
          recommendedSpecialty: response.recommendedSpecialty,
          approvalAction: response.approvalAction,
          disclaimer: response.disclaimer,
          timestamp: new Date().toISOString(),
        }]);
      } else {
        const response = await aiChatService.sendMessage(question);
        setMessages((current) => [...current, {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          text: response.answer,
          sources: response.sources,
          suggestions: response.suggestions,
          isEmergency: /CẢNH BÁO CẤP CỨU|gọi ngay 115/i.test(response.answer),
          timestamp: new Date().toISOString(),
        }]);
      }
    } catch (error) {
      const serverMessage = error?.response?.status === 429
        ? error.response.data?.message
        : null;
      setMessages((current) => [...current, {
        id: `error-${Date.now()}`,
        role: "assistant",
        text: serverMessage || SAFE_ERROR_MESSAGE,
        retryText: question,
        isError: true,
        timestamp: new Date().toISOString(),
      }]);
    } finally {
      loadingRef.current = false;
      setIsLoading(false);
    }
  }

  function handleSend(event) {
    event?.preventDefault();
    const question = input.trim();
    if (!question || loadingRef.current) return;
    setMessages((current) => [...current, {
      id: `user-${Date.now()}`,
      role: "user",
      text: question,
      timestamp: new Date().toISOString(),
    }]);
    setInput("");
    if (inputRef.current) {
      inputRef.current.style.height = "24px";
      inputRef.current.style.overflowY = "hidden";
    }
    shouldStickToBottomRef.current = true;
    requestAnswer(question);
  }

  function handleRetry(message) {
    shouldStickToBottomRef.current = true;
    requestAnswer(message.retryText, message.id);
  }

  function fillSuggestion(suggestion) {
    setInput(suggestion.slice(0, maxMessageLength));
    if (inputRef.current) inputRef.current.style.height = "24px";
    inputRef.current?.focus();
  }

  function toggleOpen() {
    setIsOpen((current) => {
      if (!current) shouldStickToBottomRef.current = true;
      return !current;
    });
  }

  function handleInputChange(event) {
    const value = event.target.value.slice(0, maxMessageLength);
    setInput(value);
    event.target.style.height = "24px";
    const nextHeight = Math.min(event.target.scrollHeight, 90);
    event.target.style.height = `${nextHeight}px`;
    event.target.style.overflowY = event.target.scrollHeight > 90 ? "auto" : "hidden";
  }

  function handleScroll() {
    const element = messageAreaRef.current;
    if (!element) return;
    shouldStickToBottomRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 64;
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      handleSend();
    }
  }

  if (shouldHideWidget(pathname)) return null;

  return (
    <div className="ai-chat-widget">
      {isOpen ? (
        <section className="ai-chat-window" role="dialog" aria-label="MediUTE AI Trợ lý Y tế">
          <header className="ai-chat-header">
            <div className="ai-chat-header__avatar"><Bot size={20} aria-hidden="true" /></div>
            <div className="ai-chat-header__copy">
              <strong>MediUTE AI</strong>
              <span>{isAuthenticated ? "Trợ lý sức khỏe & điều hướng hệ thống" : "Tra cứu bác sĩ & sức khỏe"}</span>
            </div>
            <div className="ai-chat-header__actions">
              {isAuthenticated ? (
                <>
                  <button
                    className="ai-chat-header__icon-btn"
                    type="button"
                    onClick={toggleHistory}
                    aria-label="Lịch sử trò chuyện"
                    title="Lịch sử trò chuyện"
                  >
                    <History size={17} />
                  </button>
                  <button
                    className="ai-chat-header__icon-btn"
                    type="button"
                    onClick={startNewConversation}
                    aria-label="Cuộc trò chuyện mới"
                    title="Cuộc trò chuyện mới"
                  >
                    <Plus size={18} />
                  </button>
                </>
              ) : null}
              <button className="ai-chat-header__close" type="button" onClick={() => setIsOpen(false)} aria-label="Đóng chat">
                <X size={19} />
              </button>
            </div>
          </header>

          {!isAuthenticated ? (
            <div className="ai-chat-auth-hint">
              <span>Chế độ khách chưa nhớ ngữ cảnh giữa các lượt. Đăng nhập để AI theo dõi triệu chứng &amp; lưu lịch sử.</span>
              <Link to="/login">Đăng nhập</Link>
            </div>
          ) : null}

          {showHistory && isAuthenticated ? (
            <div className="ai-chat-history" aria-label="Danh sách cuộc trò chuyện">
              <div className="ai-chat-history__header">
                <strong>Lịch sử trò chuyện</strong>
                <button type="button" onClick={startNewConversation}>+ Cuộc mới</button>
              </div>
              {historyLoading ? (
                <p className="ai-chat-history__empty">Đang tải lịch sử...</p>
              ) : conversations.length === 0 ? (
                <p className="ai-chat-history__empty">Chưa có cuộc trò chuyện nào.</p>
              ) : (
                <ul className="ai-chat-history__list">
                  {conversations.map((conv) => (
                    <li
                      key={conv.id}
                      className={`ai-chat-history__item${activeConversationId === conv.id ? " ai-chat-history__item--active" : ""}`}
                    >
                      <button
                        type="button"
                        className="ai-chat-history__select"
                        onClick={() => openConversation(conv.id)}
                      >
                        <span className="ai-chat-history__title">{conv.title}</span>
                        <span className="ai-chat-history__meta">{formatTime(conv.last_message_at || conv.updated_at)}</span>
                      </button>
                      <button
                        type="button"
                        className="ai-chat-history__delete"
                        aria-label="Xóa cuộc trò chuyện"
                        onClick={(e) => removeConversation(e, conv.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <>
              <div className="ai-chat-messages" ref={messageAreaRef} onScroll={handleScroll} aria-live="polite">
                {messages.map((message, index) => {
                  const isLastMessage = index === messages.length - 1;
                  const isNonTriageMode = message.mode && message.mode !== "MEDICAL_TRIAGE";
                  const badgeInfo = message.id === "welcome" || message.isEmergency
                    ? null
                    : isNonTriageMode
                      ? MODE_META[message.mode]
                      : (message.riskLevel && RISK_META[message.riskLevel]);
                  return (
                    <article
                      ref={isLastMessage ? lastMessageRef : null}
                      className={`ai-chat-message ai-chat-message--${message.role}${message.isEmergency ? " ai-chat-message--emergency" : ""}`}
                      key={message.id}
                    >
                      {message.role === "assistant" ? (
                        <span className={`ai-chat-message__avatar${message.isEmergency ? " ai-chat-message__avatar--emergency" : ""}`}>
                          {message.isEmergency ? <AlertTriangle size={14} /> : <Sparkles size={14} />}
                        </span>
                      ) : null}
                      <div className="ai-chat-message__body">
                        {message.role === "assistant" && message.isEmergency ? (
                          <div className="ai-chat-emergency-banner" role="alert">
                            <div className="ai-chat-emergency-banner__title">
                              <AlertTriangle size={16} />
                              <span>Tình huống cần cấp cứu ngay</span>
                            </div>
                            <a className="ai-chat-emergency-banner__call" href="tel:115">
                              <PhoneCall size={15} />
                              Gọi 115 ngay
                            </a>
                          </div>
                        ) : null}

                        {message.role === "assistant" && !message.isEmergency && badgeInfo ? (
                          <span className={`ai-chat-risk ${badgeInfo.className}`}>{badgeInfo.label}</span>
                        ) : null}

                        <div className={`ai-chat-bubble${message.isError ? " ai-chat-bubble--error" : ""}${message.isEmergency ? " ai-chat-bubble--emergency" : ""}`}>
                          {message.role === "assistant" ? <SafeMarkdown text={message.text} /> : <p>{message.text}</p>}
                        </div>

                        {message.timestamp ? (
                          <span className="ai-chat-timestamp">{formatTime(message.timestamp)}</span>
                        ) : null}

                        {message.disclaimer && !message.isEmergency ? (
                          <p className="ai-chat-disclaimer">{message.disclaimer}</p>
                        ) : null}

                        {message.role === "assistant" ? <ActionLinks message={message} /> : null}

                        {message.isError ? (
                          <button className="ai-chat-retry" type="button" onClick={() => handleRetry(message)} disabled={isLoading}>
                            <RotateCcw size={14} /> Thử lại
                          </button>
                        ) : null}

                        {message.role === "assistant" ? <SourceList sources={message.sources} /> : null}

                        {message.suggestions?.length ? (
                          <div className="ai-chat-suggestions">
                            {message.suggestions.map((suggestion, index) => (
                              <button type="button" key={`${message.id}-suggestion-${index}`} onClick={() => fillSuggestion(suggestion)} disabled={isLoading}>
                                {suggestion}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
                {isLoading ? (
                  <div className="ai-chat-typing" role="status">
                    <span className="ai-chat-message__avatar"><Sparkles size={14} /></span>
                    <span>MediUTE AI đang phân tích an toàn<span className="ai-chat-typing__dots">...</span></span>
                  </div>
                ) : null}
                <div ref={bottomRef} />
              </div>

              <form className="ai-chat-composer" onSubmit={handleSend}>
                <div className="ai-chat-composer__field">
                  <textarea
                    ref={inputRef}
                    value={input}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    placeholder="Nhập triệu chứng hoặc câu hỏi..."
                    aria-label="Nhập triệu chứng hoặc câu hỏi"
                    maxLength={maxMessageLength}
                    rows={1}
                    disabled={isLoading}
                  />
                  <button type="submit" aria-label="Gửi tin nhắn" disabled={!input.trim() || isLoading}>
                    <Send size={17} />
                  </button>
                </div>
                <div className="ai-chat-composer__footer">
                  <span>Khẩn cấp hãy gọi <strong>115</strong>. Thông tin chỉ mang tính tham khảo.</span>
                  <span>{input.length}/{maxMessageLength}</span>
                </div>
              </form>
            </>
          )}
        </section>
      ) : null}

      <button
        className={`ai-chat-launcher${isOpen ? " ai-chat-launcher--open" : ""}`}
        type="button"
        aria-label={isOpen ? "Đóng MediUTE AI" : "Mở MediUTE AI"}
        aria-expanded={isOpen}
        onClick={toggleOpen}
      >
        {isOpen ? <X size={24} /> : <MessageCircle size={25} />}
        {!isOpen ? <span className="ai-chat-launcher__badge">AI</span> : null}
      </button>
    </div>
  );
}

export default AIChatWidget;
