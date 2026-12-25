import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpenText,
  CalendarCheck2,
  CalendarClock,
  CalendarPlus,
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  CircleHelp,
  FileHeart,
  Home,
  Info,
  Menu,
  MessageSquareHeart,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  Star,
  Stethoscope,
  ThumbsDown,
  ThumbsUp,
  UserRound,
  Users,
  Video,
  X,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../context/auth-context.js";
import patientGuideService from "../../services/patient-guide.service.js";
import { PATIENT_GUIDES_FALLBACK } from "../../data/patient-guides.fallback.js";
import HelpAssistantDrawer from "./HelpAssistantDrawer.jsx";
import "./patient-guides.css";

const GUIDE_ICON_MAP = {
  "Tài khoản": UserRound,
  "Tìm dịch vụ": Stethoscope,
  "Đặt lịch": CalendarPlus,
  "Lịch hẹn": CalendarClock,
  "Tư vấn trực tuyến": Video,
  "Hồ sơ sức khỏe": FileHeart,
  "Đánh giá": Star,
  "Trợ giúp": Sparkles,
};

function getGuideIcon(category) {
  return GUIDE_ICON_MAP[category] || BookOpenText;
}

function getRoleSubtitle(user) {
  const roleName = String(user?.role?.name || user?.role || "").toUpperCase();
  if (roleName.includes("DOCTOR")) return "Bác sĩ • Cổng làm việc MediUTE";
  if (roleName.includes("ADMIN")) return "Quản trị viên • Hệ thống MediUTE";
  if (roleName.includes("STAFF") || roleName.includes("RECEPTION")) {
    return "Nhân viên y tế • Vận hành cơ sở";
  }
  if (user) return "Bệnh nhân • Cổng chăm sóc sức khỏe";
  return "Khách truy cập • Hướng dẫn bệnh nhân MediUTE";
}

function getUserInitials(user) {
  const name = user?.full_name || user?.fullName || user?.name || user?.email || "";
  if (!name) return "";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function getFeedbackStorageKey(guideId) {
  return `mediute_help_feedback_${guideId}`;
}

function readStoredFeedback(guideId) {
  try {
    return window.localStorage.getItem(getFeedbackStorageKey(guideId)) || null;
  } catch {
    return null;
  }
}

function writeStoredFeedback(guideId, value) {
  try {
    window.localStorage.setItem(getFeedbackStorageKey(guideId), value);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function renderSectionBody(content) {
  const lines = String(content || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const looksLikeChecklist =
    lines.length >= 2 && lines.every((line) => /^\d+\.\s+/.test(line));

  if (!looksLikeChecklist) {
    return <p>{content}</p>;
  }

  return (
    <ol className="hc-checklist">
      {lines.map((line, index) => (
        <li key={index}>{line.replace(/^\d+\.\s+/, "")}</li>
      ))}
    </ol>
  );
}

function MediUteMark() {
  return (
    <span className="hc-brand__mark" aria-hidden="true">
      <svg width="26" height="26" viewBox="0 0 28 28" fill="none">
        <path
          d="M5 10.5C5 8.57 6.57 7 8.5 7H17.2L13.7 13H5V10.5Z"
          fill="#16A34A"
        />
        <path
          d="M23 17.5C23 19.43 21.43 21 19.5 21H10.8L14.3 15H23V17.5Z"
          fill="#0E7C00"
        />
      </svg>
    </span>
  );
}

function PatientGuides() {
  const { guideId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const searchInputRef = useRef(null);

  const [guides, setGuides] = useState(PATIENT_GUIDES_FALLBACK);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Tất cả");
  const [loading, setLoading] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const loadGuides = useCallback(() => {
    setLoading(true);
    return patientGuideService
      .list()
      .then((items) => {
        if (Array.isArray(items) && items.length > 0) {
          setGuides(items);
        } else {
          setGuides(PATIENT_GUIDES_FALLBACK);
        }
      })
      .catch(() => {
        setGuides(PATIENT_GUIDES_FALLBACK);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let active = true;
    patientGuideService
      .list()
      .then((items) => {
        if (!active) return;
        if (Array.isArray(items) && items.length > 0) {
          setGuides(items);
        }
      })
      .catch(() => {
        if (!active) return;
        setGuides(PATIENT_GUIDES_FALLBACK);
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!guideId) {
      setFeedback(null);
      return;
    }
    setFeedback(readStoredFeedback(guideId));
  }, [guideId]);

  // Ctrl/Cmd + K focuses pill search bar
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const activeIndex = useMemo(
    () => (guideId ? guides.findIndex((item) => item.id === guideId) : -1),
    [guides, guideId]
  );
  const activeGuide = activeIndex >= 0 ? guides[activeIndex] : null;
  const isMissingGuide = Boolean(guideId) && !loading && !activeGuide;
  const prevGuide = activeIndex > 0 ? guides[activeIndex - 1] : null;
  const nextGuide =
    activeIndex >= 0 && activeIndex < guides.length - 1 ? guides[activeIndex + 1] : null;

  const categories = useMemo(
    () => ["Tất cả", ...Array.from(new Set(guides.map((item) => item.category)))],
    [guides]
  );

  const results = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("vi");
    return guides.filter((item) => {
      if (category !== "Tất cả" && item.category !== category) return false;
      if (!needle) return true;
      const body = [
        item.title,
        item.description,
        item.category,
        ...item.sections.flatMap((section) => [section.title, section.content]),
        ...item.faqs.flatMap((faq) => [faq.question, faq.answer]),
      ]
        .join(" ")
        .toLocaleLowerCase("vi");
      return body.includes(needle);
    });
  }, [guides, query, category]);

  const navItems = useMemo(
    () => [
      { label: "Trang chủ", to: "/", icon: Home },
      { label: "Lịch khám", to: "/doctors", icon: CalendarClock },
      { label: "Bệnh nhân", to: user ? "/patient/profiles" : "/login", icon: Users },
      { label: "Đặt lịch", to: "/clinical-services", icon: CalendarCheck2 },
      { label: "Hồ sơ", to: user ? "/patient/health-record" : "/login", icon: FileHeart },
    ],
    [user]
  );

  const displayName = user?.full_name || user?.fullName || user?.name || "Tài khoản";
  const initials = getUserInitials(user);
  const roleSubtitle = getRoleSubtitle(user);

  const handleSearchChange = (event) => {
    const nextValue = event.target.value;
    setQuery(nextValue);
    if (guideId && nextValue.trim()) {
      navigate("/help");
    }
  };

  const handleResetFilters = () => {
    setQuery("");
    setCategory("Tất cả");
  };

  const handleFeedback = (value) => {
    if (!activeGuide) return;
    setFeedback(value);
    writeStoredFeedback(activeGuide.id, value);
  };

  const ActiveIcon = activeGuide ? getGuideIcon(activeGuide.category) : BookOpenText;

  return (
    <div className="hc-canvas">
      <div className={`hc-shell ${collapsed ? "is-collapsed" : ""}`}>
        {/* Top Bar */}
        <header className="hc-topbar">
          <div className="hc-topbar__left">
            <button
              type="button"
              className="hc-icon-btn hc-mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu điều hướng"
            >
              <Menu size={19} aria-hidden="true" />
            </button>

            <Link to="/" className="hc-brand" aria-label="Về trang chủ MediUTE">
              <MediUteMark />
              <span className="hc-brand__text">MediUTE</span>
            </Link>
          </div>

          <label className="hc-search" aria-label="Tìm kiếm hướng dẫn">
            <Search size={17} aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={handleSearchChange}
              placeholder="Tìm kiếm hướng dẫn..."
              aria-label="Tìm kiếm hướng dẫn sử dụng"
            />
            {query ? (
              <button
                type="button"
                className="hc-search__clear"
                onClick={() => setQuery("")}
                aria-label="Xóa từ khóa tìm kiếm"
              >
                <X size={15} aria-hidden="true" />
              </button>
            ) : (
              <kbd className="hc-search__kbd" aria-hidden="true">
                Ctrl K
              </kbd>
            )}
          </label>

          <div className="hc-topbar__right">
            <Link
              to={user ? "/patient/profile" : "/login"}
              className="hc-icon-btn"
              aria-label="Cài đặt tài khoản"
              title="Cài đặt tài khoản"
            >
              <Settings size={18} aria-hidden="true" />
            </Link>
            <Link
              to={user ? "/patient/notifications" : "/login"}
              className="hc-icon-btn"
              aria-label="Thông báo"
              title="Thông báo"
            >
              <Bell size={18} aria-hidden="true" />
            </Link>
            <Link
              to={user ? "/patient/profile" : "/login"}
              className="hc-user"
              title={user ? displayName : "Đăng nhập MediUTE"}
            >
              <span className="hc-user__avatar" aria-hidden="true">
                {user?.avatar_url ? (
                  <img src={user.avatar_url} alt="" />
                ) : initials ? (
                  initials
                ) : (
                  <UserRound size={16} />
                )}
              </span>
              <span className="hc-user__name">{user ? displayName : "Đăng nhập"}</span>
              <ChevronDown size={14} className="hc-user__caret" aria-hidden="true" />
            </Link>
          </div>
        </header>

        {/* Body */}
        <div className="hc-body">
          {/* Mobile backdrop */}
          {mobileMenuOpen && (
            <div
              className="hc-sidebar-backdrop"
              role="presentation"
              onClick={() => setMobileMenuOpen(false)}
            />
          )}

          {/* Sidebar */}
          <aside
            className={`hc-sidebar ${mobileMenuOpen ? "is-mobile-open" : ""}`}
            aria-label="Điều hướng chính"
          >
            <button
              type="button"
              className="hc-collapse-btn"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
              title={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
            >
              {collapsed ? (
                <ChevronsRight size={14} aria-hidden="true" />
              ) : (
                <ChevronsLeft size={14} aria-hidden="true" />
              )}
            </button>

            <div className="hc-sidebar__mobile-head">
              <span className="hc-brand__text">MediUTE</span>
              <button
                type="button"
                className="hc-icon-btn"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Đóng menu"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <nav className="hc-nav">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    to={item.to}
                    className="hc-nav__item"
                    onClick={() => setMobileMenuOpen(false)}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon size={18} aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              <div className="hc-nav__divider" aria-hidden="true" />

              <Link
                to="/help"
                className="hc-nav__item is-active"
                aria-current="page"
                onClick={() => setMobileMenuOpen(false)}
                title={collapsed ? "Trung tâm trợ giúp" : undefined}
              >
                <CircleHelp size={18} aria-hidden="true" />
                <span>Trung tâm trợ giúp</span>
              </Link>
            </nav>

            <footer className="hc-sidebar__footer">
              <span>v1.0 • © 2026 MediUTE</span>
            </footer>
          </aside>

          {/* Main Content */}
          <main className="hc-main">
            {guideId && loading ? (
              <div className="hc-detail-card" aria-busy="true" role="status">
                <span className="hc-skel hc-skel--short" />
                <span className="hc-skel hc-skel--title" />
                <span className="hc-skel hc-skel--block" />
                <span className="hc-skel hc-skel--block" />
              </div>
            ) : isMissingGuide ? (
              <section className="hc-empty" role="alert">
                <span className="hc-card__icon">
                  <CircleHelp size={24} aria-hidden="true" />
                </span>
                <h1>Không tìm thấy bài hướng dẫn</h1>
                <p>Đường dẫn này có thể đã thay đổi hoặc không còn tồn tại trong hệ thống.</p>
                <Link to="/help" className="hc-pill-btn">
                  <ArrowLeft size={16} aria-hidden="true" />
                  Quay lại Trung tâm trợ giúp
                </Link>
              </section>
            ) : activeGuide ? (
              <article className="hc-detail">
                <nav className="hc-breadcrumb" aria-label="Đường dẫn">
                  <Link to="/help">Trung tâm trợ giúp</Link>
                  <ChevronRight size={14} aria-hidden="true" />
                  <span>{activeGuide.category}</span>
                  <ChevronRight size={14} aria-hidden="true" />
                  <span aria-current="page">{activeGuide.title}</span>
                </nav>

                <div className="hc-detail-card">
                  <header className="hc-detail__header">
                    <div className="hc-detail__top-row">
                      <span className="hc-card__icon" aria-hidden="true">
                        <ActiveIcon size={22} />
                      </span>
                      <span className="hc-detail__category">{activeGuide.category}</span>
                      <span className="hc-detail__meta">
                        {activeGuide.sections.length} bước
                        {activeGuide.faqs.length > 0 ? ` • ${activeGuide.faqs.length} FAQ` : ""}
                      </span>
                    </div>

                    <h1>{activeGuide.title}</h1>
                    <p>{activeGuide.description}</p>
                  </header>

                  {activeGuide.sections.length > 0 && (
                    <div className="hc-steps" aria-label="Các bước hướng dẫn">
                      {activeGuide.sections.map((section, index) => (
                        <section
                          className="hc-step"
                          id={section.id}
                          key={section.id}
                        >
                          <div className="hc-step__badge" aria-hidden="true">
                            {String(index + 1).padStart(2, "0")}
                          </div>
                          <div className="hc-step__content">
                            <h2>{section.title}</h2>
                            {renderSectionBody(section.content)}
                          </div>
                        </section>
                      ))}
                    </div>
                  )}

                  {activeGuide.faqs.length > 0 && (
                    <section className="hc-faq" id="faq">
                      <h2>Câu hỏi thường gặp</h2>
                      <div className="hc-faq__list">
                        {activeGuide.faqs.map((faq) => (
                          <details className="hc-faq__item" key={faq.question}>
                            <summary>
                              <span>{faq.question}</span>
                              <ChevronDown size={17} aria-hidden="true" />
                            </summary>
                            <div className="hc-faq__answer">
                              <p>{faq.answer}</p>
                            </div>
                          </details>
                        ))}
                      </div>
                    </section>
                  )}

                  <aside className="hc-notice">
                    <Info size={17} aria-hidden="true" />
                    <p>
                      Nội dung trên chỉ hướng dẫn thao tác trên website MediUTE và không
                      thay thế tư vấn, chẩn đoán hoặc điều trị y tế trực tiếp từ bác sĩ.
                    </p>
                  </aside>

                  {/* Helpful Feedback */}
                  <div className="hc-feedback">
                    <div>
                      <strong>Bài viết này có hữu ích không?</strong>
                      <span>
                        {feedback === "up"
                          ? "Cảm ơn phản hồi tích cực của bạn!"
                          : feedback === "down"
                          ? "Cảm ơn bạn đã góp ý. Bạn có thể hỏi MediUTE AI để được hỗ trợ kỹ hơn."
                          : "Phản hồi giúp MediUTE cải thiện nội dung hướng dẫn."}
                      </span>
                    </div>
                    <div className="hc-feedback__actions">
                      <button
                        type="button"
                        className={`hc-feedback__btn ${feedback === "up" ? "is-selected" : ""}`}
                        onClick={() => handleFeedback("up")}
                        aria-pressed={feedback === "up"}
                      >
                        <ThumbsUp size={15} aria-hidden="true" />
                        Hữu ích
                      </button>
                      <button
                        type="button"
                        className={`hc-feedback__btn ${feedback === "down" ? "is-selected-down" : ""}`}
                        onClick={() => handleFeedback("down")}
                        aria-pressed={feedback === "down"}
                      >
                        <ThumbsDown size={15} aria-hidden="true" />
                        Chưa hữu ích
                      </button>
                      <button
                        type="button"
                        className="hc-pill-btn hc-pill-btn--sm"
                        onClick={() => setAssistantOpen(true)}
                      >
                        <Sparkles size={14} aria-hidden="true" />
                        Hỏi AI
                      </button>
                    </div>
                  </div>

                  {/* Prev / Next Navigation */}
                  {(prevGuide || nextGuide) && (
                    <nav className="hc-pager" aria-label="Điều hướng bài hướng dẫn">
                      {prevGuide ? (
                        <Link to={`/help/${prevGuide.id}`} className="hc-pager__link">
                          <span className="hc-pager__label">
                            <ArrowLeft size={14} aria-hidden="true" />
                            Bài trước
                          </span>
                          <strong>{prevGuide.title}</strong>
                        </Link>
                      ) : (
                        <span />
                      )}
                      {nextGuide && (
                        <Link
                          to={`/help/${nextGuide.id}`}
                          className="hc-pager__link hc-pager__link--next"
                        >
                          <span className="hc-pager__label">
                            Bài tiếp theo
                            <ArrowRight size={14} aria-hidden="true" />
                          </span>
                          <strong>{nextGuide.title}</strong>
                        </Link>
                      )}
                    </nav>
                  )}
                </div>
              </article>
            ) : (
              <>
                <div className="hc-heading-row">
                  <h1 className="hc-title">Trung tâm trợ giúp</h1>
                </div>

                {/* Help Banner */}
                <section className="hc-banner" aria-label="Hỗ trợ nhanh">
                  <div className="hc-banner__text">
                    <h2>Bạn cần hỗ trợ?</h2>
                    <p>{roleSubtitle}</p>
                  </div>
                  <button
                    type="button"
                    className="hc-pill-btn"
                    onClick={() => setAssistantOpen(true)}
                  >
                    Trợ giúp
                  </button>
                </section>

                {/* Subtle Category Pills */}
                <div className="hc-filter-row" role="tablist" aria-label="Lọc theo chủ đề">
                  {categories.map((item) => {
                    const active = category === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        className={`hc-filter-pill ${active ? "is-active" : ""}`}
                        onClick={() => setCategory(item)}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>

                {/* Cards Grid */}
                {results.length > 0 ? (
                  <section className="hc-grid" aria-label="Danh sách bài hướng dẫn">
                    {results.map((item) => {
                      const Icon = getGuideIcon(item.category);
                      return (
                        <Link
                          to={`/help/${item.id}`}
                          key={item.id}
                          className="hc-card"
                        >
                          <span className="hc-card__icon" aria-hidden="true">
                            <Icon size={21} />
                          </span>
                          <h2>{item.title}</h2>
                          <p>{item.description}</p>
                          <span className="hc-card__more">
                            Xem thêm
                            <ArrowRight size={14} aria-hidden="true" />
                          </span>
                        </Link>
                      );
                    })}
                  </section>
                ) : (
                  <section className="hc-empty">
                    <span className="hc-card__icon" aria-hidden="true">
                      <Search size={21} />
                    </span>
                    <h2>Không tìm thấy bài viết phù hợp</h2>
                    <p>
                      Thử từ khóa khác hoặc đặt lại bộ lọc để xem lại toàn bộ {guides.length} bài hướng dẫn.
                    </p>
                    <button
                      type="button"
                      className="hc-pill-btn"
                      onClick={handleResetFilters}
                    >
                      <RotateCcw size={15} aria-hidden="true" />
                      Xem tất cả
                    </button>
                  </section>
                )}

                {loading && guides.length === 0 && (
                  <button type="button" onClick={loadGuides} hidden>
                    Tải lại
                  </button>
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {/* MediUTE AI Drawer */}
      <HelpAssistantDrawer
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        guides={guides}
      />
    </div>
  );
}

export default PatientGuides;
