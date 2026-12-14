import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  ChevronRight,
  HeartPulse,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  UserCircle,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import NotificationBell from "../common/NotificationBell/NotificationBell";
import { useAuth } from "../../context/auth-context";
import { resolveMediaUrl } from "../../utils/media";

const MOBILE_QUERY = "(max-width: 1024px)";

function getIsMobile() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia(MOBILE_QUERY).matches
  );
}

function getDisplayName(user) {
  const fullName = [user?.last_name, user?.first_name]
    .filter(Boolean)
    .join(" ")
    .trim();
  return fullName || user?.email || "Người dùng";
}

function PortalLayout({
  roleName,
  roleLabel,
  sectionLabel,
  title,
  subtitle,
  navGroups,
  notificationTo,
  profileTo,
  settingsTo,
  searchPlaceholder = "Tìm trang...",
  accountMeta,
  children,
}) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const roleKey = roleName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const collapseKey = `medite_portal_collapsed_${roleKey}`;

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(collapseKey) === "1";
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(getIsMobile);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const sidebarRef = useRef(null);
  const menuTriggerRef = useRef(null);
  const searchRef = useRef(null);
  const userMenuRef = useRef(null);
  const sidebarFocusRef = useRef(false);

  const navItems = useMemo(
    () =>
      navGroups.flatMap((group) =>
        group.items.map((item) => ({ ...item, group: group.label })),
      ),
    [navGroups],
  );

  const results = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return [];

    return navItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(keyword) ||
          item.path.toLowerCase().includes(keyword) ||
          item.group.toLowerCase().includes(keyword),
      )
      .slice(0, 6);
  }, [navItems, query]);

  const displayName = getDisplayName(user);
  const avatar = resolveMediaUrl(user?.avatar);
  const initials = displayName.charAt(0).toUpperCase();
  const homePath = navItems[0]?.path || "/";
  const sidebarCollapsed = isMobile ? false : collapsed;
  const drawerHidden = isMobile && !mobileOpen;

  useEffect(() => {
    try {
      localStorage.setItem(collapseKey, collapsed ? "1" : "0");
    } catch {
      // ignore storage errors
    }
  }, [collapseKey, collapsed]);

  useEffect(() => {
    const mediaQuery = window.matchMedia(MOBILE_QUERY);
    const onChange = (event) => {
      if (event.matches) {
        sidebarFocusRef.current = Boolean(
          sidebarRef.current?.contains(document.activeElement),
        );
      }
      setIsMobile(event.matches);
      if (!event.matches) setMobileOpen(false);
    };

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", onChange);
    } else {
      mediaQuery.addListener(onChange);
    }

    return () => {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener("change", onChange);
      } else {
        mediaQuery.removeListener(onChange);
      }
    };
  }, []);

  useEffect(() => {
    const onPointerDown = (event) => {
      if (!searchRef.current?.contains(event.target)) setSearchOpen(false);
      if (!userMenuRef.current?.contains(event.target)) setShowUserMenu(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setShowUserMenu(false);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (mobileOpen) {
      sidebarFocusRef.current = false;
      return;
    }
    if (!isMobile) {
      sidebarFocusRef.current = false;
      return;
    }
    const panel = sidebarRef.current;
    if (
      sidebarFocusRef.current ||
      (panel && panel.contains(document.activeElement))
    ) {
      sidebarFocusRef.current = false;
      menuTriggerRef.current?.focus();
    }
  }, [isMobile, mobileOpen]);

  useEffect(() => {
    if (!mobileOpen) return undefined;

    const panel = sidebarRef.current;
    const previousFocus = document.activeElement;
    const getFocusable = () =>
      panel
        ? [
            ...panel.querySelectorAll(
              'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled])',
            ),
          ].filter((element) => element.getClientRects().length > 0)
        : [];

    getFocusable()[0]?.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        return;
      }

      if (event.key !== "Tab") return;

      const items = getFocusable();
      if (items.length === 0) return;

      const first = items[0];
      const last = items[items.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, [mobileOpen]);

  const closeMobile = () => {
    if (mobileOpen) setMobileOpen(false);
  };

  const goToResult = (path) => {
    navigate(path);
    setQuery("");
    setSearchOpen(false);
    closeMobile();
  };

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    if (results.length > 0) goToResult(results[0].path);
  };

  const handleLogout = async () => {
    await logout();
    toast.success("Đã đăng xuất");
    navigate("/login");
  };

  return (
    <div
      className={`admin-layout admin-layout--managed portal-layout portal-layout--${roleKey}`}
    >
      <aside
        id="portal-sidebar"
        ref={sidebarRef}
        className={[
          "admin-sidebar",
          "portal-sidebar",
          sidebarCollapsed ? "collapsed" : "",
          mobileOpen ? "mobile-open" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-label={`Điều hướng ${sectionLabel}`}
        aria-hidden={drawerHidden ? "true" : undefined}
        inert={drawerHidden}
      >
        <div className="sidebar-top">
          <Link
            to={homePath}
            className="sidebar-logo"
            aria-label={`MediUTE - ${sectionLabel}`}
            onClick={closeMobile}
          >
            <span className="sidebar-logo-mark" aria-hidden="true">
              <HeartPulse size={20} />
            </span>
            {!sidebarCollapsed && (
              <span className="sidebar-logo-text">
                Medi<strong>UTE</strong>
              </span>
            )}
          </Link>

          <button
            type="button"
            className="sidebar-toggle"
            aria-label={
              sidebarCollapsed
                ? "Mở rộng menu"
                : "Thu gọn menu"
            }
            aria-expanded={!sidebarCollapsed}
            aria-controls="portal-sidebar"
            onClick={() => setCollapsed((current) => !current)}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen size={18} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={18} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className="sidebar-mobile-close"
            aria-label="Đóng menu"
            onClick={closeMobile}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <nav className="sidebar-menu" aria-label={`Menu ${sectionLabel}`}>
          {navGroups.map((group) => (
            <div className="sidebar-group" key={group.label}>
              {!sidebarCollapsed && (
                <p className="sidebar-group-label">{group.label}</p>
              )}
              {group.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.end}
                  title={sidebarCollapsed ? item.title : undefined}
                  aria-label={item.title}
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    isActive ? "sidebar-item active" : "sidebar-item"
                  }
                >
                  <span className="sidebar-icon">{item.icon}</span>
                  {!sidebarCollapsed && (
                    <span className="sidebar-item-label">{item.title}</span>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          {profileTo ? (
            <Link
              to={profileTo}
              className="sidebar-user"
              title={sidebarCollapsed ? displayName : undefined}
              onClick={closeMobile}
            >
              {avatar ? (
                <img src={avatar} alt="" className="sidebar-user-avatar" />
              ) : (
                <span
                  className="sidebar-user-avatar sidebar-user-avatar--fallback"
                  aria-hidden="true"
                >
                  {initials}
                </span>
              )}
              {!sidebarCollapsed && (
                <>
                  <span className="sidebar-user-info">
                    <strong>{displayName}</strong>
                    <small>{accountMeta || roleLabel}</small>
                  </span>
                  <ChevronRight
                    size={16}
                    aria-hidden="true"
                    className="sidebar-user-arrow"
                  />
                </>
              )}
            </Link>
          ) : (
            <div
              className="sidebar-user"
              title={sidebarCollapsed ? displayName : undefined}
            >
              {avatar ? (
                <img src={avatar} alt="" className="sidebar-user-avatar" />
              ) : (
                <span
                  className="sidebar-user-avatar sidebar-user-avatar--fallback"
                  aria-hidden="true"
                >
                  {initials}
                </span>
              )}
              {!sidebarCollapsed && (
                <span className="sidebar-user-info">
                  <strong>{displayName}</strong>
                  <small>{accountMeta || roleLabel}</small>
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            className="logout-btn"
            aria-label="Đăng xuất"
            title={sidebarCollapsed ? "Đăng xuất" : undefined}
            onClick={handleLogout}
          >
            <LogOut size={18} aria-hidden="true" />
            {!sidebarCollapsed && <span>Đăng xuất</span>}
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="admin-sidebar-overlay"
          aria-hidden="true"
          onClick={closeMobile}
        />
      )}

      <div className={sidebarCollapsed ? "admin-main collapsed" : "admin-main"}>
        <header className="admin-header portal-header">
          <div className="admin-header-left">
            <button
              type="button"
              ref={menuTriggerRef}
              className="admin-menu-trigger"
              aria-label="Mở menu"
              aria-controls="portal-sidebar"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={20} aria-hidden="true" />
            </button>

            <div className="admin-header-titles">
              <nav className="admin-breadcrumb" aria-label="Breadcrumb">
                <Link to={homePath}>{sectionLabel}</Link>
                <span aria-hidden="true">/</span>
                <span aria-current="page">{title}</span>
              </nav>
              <h1>{title}</h1>
              {subtitle && <p className="admin-header-subtitle">{subtitle}</p>}
            </div>
          </div>

          <div className="admin-header-right">
            <form
              className="admin-search"
              role="search"
              ref={searchRef}
              onSubmit={handleSearchSubmit}
            >
              <Search
                size={17}
                className="admin-search-icon"
                aria-hidden="true"
              />
              <input
                type="search"
                role="combobox"
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                aria-autocomplete="list"
                aria-haspopup="listbox"
                aria-expanded={searchOpen && Boolean(query.trim())}
                aria-controls="portal-search-results"
                autoComplete="off"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
              />
              {query && (
                <button
                  type="button"
                  className="admin-search-clear"
                  aria-label="Xóa từ khóa tìm kiếm"
                  onClick={() => {
                    setQuery("");
                    setSearchOpen(false);
                  }}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}

              {searchOpen && query.trim() && (
                <div
                  className="admin-search-results"
                  id="portal-search-results"
                  role={results.length > 0 ? "listbox" : undefined}
                  aria-label={
                    results.length > 0 ? "Trang phù hợp" : undefined
                  }
                >
                  {results.length === 0 ? (
                    <p className="admin-search-empty" role="status">
                      Không tìm thấy trang phù hợp.
                    </p>
                  ) : (
                    results.map((item) => (
                      <button
                        key={item.path}
                        type="button"
                        role="option"
                        aria-selected="false"
                        className="admin-search-result"
                        onClick={() => goToResult(item.path)}
                      >
                        <span className="admin-search-result-icon">
                          {item.icon}
                        </span>
                        <span>
                          <strong>{item.title}</strong>
                          <small>{item.group}</small>
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </form>

            {notificationTo && (
              <NotificationBell
                viewAllTo={notificationTo}
                buttonClassName="admin-notification"
              />
            )}

            <div className="admin-user" ref={userMenuRef}>
              <button
                type="button"
                className="admin-user-btn"
                aria-label={`Mở menu tài khoản của ${displayName}`}
                aria-haspopup="menu"
                aria-expanded={showUserMenu}
                onClick={() => setShowUserMenu((current) => !current)}
              >
                {avatar ? (
                  <img src={avatar} alt="" />
                ) : (
                  <span className="admin-user-avatar-fallback">{initials}</span>
                )}
                <span className="admin-user-info">
                  <strong>{displayName}</strong>
                  <small>{roleLabel}</small>
                </span>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className="admin-user-chevron"
                />
              </button>

              {showUserMenu && (
                <div className="admin-dropdown" role="menu">
                  {profileTo && (
                    <Link
                      to={profileTo}
                      role="menuitem"
                      onClick={() => setShowUserMenu(false)}
                    >
                      <UserCircle size={16} aria-hidden="true" />
                      Hồ sơ
                    </Link>
                  )}
                  {settingsTo && (
                    <Link
                      to={settingsTo}
                      role="menuitem"
                      onClick={() => setShowUserMenu(false)}
                    >
                      <Settings size={16} aria-hidden="true" />
                      Cài đặt
                    </Link>
                  )}
                  <button type="button" role="menuitem" onClick={handleLogout}>
                    <LogOut size={16} aria-hidden="true" />
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="admin-content portal-content" id="main-content">
          {children}
        </main>
      </div>
    </div>
  );
}

export default PortalLayout;
