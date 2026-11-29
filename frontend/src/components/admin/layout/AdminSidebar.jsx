import { useEffect, useRef } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
    ChevronRight,
    HeartPulse,
    LogOut,
    PanelLeftClose,
    PanelLeftOpen,
    X,
} from "lucide-react";
import { useAuth } from "../../../context/auth-context";
import { resolveMediaUrl } from "../../../utils/media";
import { ADMIN_NAV_GROUPS } from "./admin-nav";

const ROLE_LABELS = {
    Admin: "Quản trị viên",
    STAFF: "Nhân viên cận lâm sàng",
    Doctor: "Bác sĩ",
    Patient: "Bệnh nhân",
};

function getDisplayName(user) {
    const fullName = [user?.last_name, user?.first_name]
        .filter(Boolean)
        .join(" ")
        .trim();
    return fullName || user?.email || "Quản trị viên";
}

function AdminSidebar({ collapsed, setCollapsed, mobileOpen, onClose }) {
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const sidebarRef = useRef(null);

    useEffect(() => {
        if (!mobileOpen) return undefined;

        const panel = sidebarRef.current;
        const previousFocus = document.activeElement;
        const getFocusable = () =>
            panel
                ? [
                      ...panel.querySelectorAll(
                          'a[href], button:not([disabled])',
                      ),
                  ].filter((element) => element.getClientRects().length > 0)
                : [];

        getFocusable()[0]?.focus();

        const onKeyDown = (event) => {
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

        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("keydown", onKeyDown);
            if (
                previousFocus instanceof HTMLElement &&
                previousFocus.isConnected
            ) {
                previousFocus.focus();
            }
        };
    }, [mobileOpen]);

    const displayName = getDisplayName(user);
    const roleLabel = ROLE_LABELS[user?.role?.name] || "Quản trị viên";
    const avatar = resolveMediaUrl(user?.avatar);
    const initials = displayName.charAt(0).toUpperCase();

    const handleNavigate = () => {
        if (mobileOpen) onClose?.();
    };

    const handleLogout = async () => {
        await logout();
        toast.success("Đã đăng xuất");
        navigate("/login");
    };

    return (
        <aside
            id="admin-sidebar"
            ref={sidebarRef}
            className={[
                "admin-sidebar",
                collapsed ? "collapsed" : "",
                mobileOpen ? "mobile-open" : "",
            ]
                .filter(Boolean)
                .join(" ")}
            aria-label="Điều hướng quản trị"
        >
            <div className="sidebar-top">
                <Link
                    to="/admin"
                    className="sidebar-logo"
                    aria-label="MediUTE - Trang tổng quan"
                    onClick={handleNavigate}
                >
                    <span className="sidebar-logo-mark" aria-hidden="true">
                        <HeartPulse size={20} />
                    </span>
                    {!collapsed && (
                        <span className="sidebar-logo-text">
                            Medi<strong>UTE</strong>
                        </span>
                    )}
                </Link>

                <button
                    type="button"
                    className="sidebar-toggle"
                    aria-label={
                        collapsed
                            ? "Mở rộng menu quản trị"
                            : "Thu gọn menu quản trị"
                    }
                    aria-expanded={!collapsed}
                    aria-controls="admin-sidebar"
                    onClick={() => setCollapsed(!collapsed)}
                >
                    {collapsed ? (
                        <PanelLeftOpen size={18} aria-hidden="true" />
                    ) : (
                        <PanelLeftClose size={18} aria-hidden="true" />
                    )}
                </button>

                <button
                    type="button"
                    className="sidebar-mobile-close"
                    aria-label="Đóng menu quản trị"
                    onClick={onClose}
                >
                    <X size={20} aria-hidden="true" />
                </button>
            </div>

            <nav className="sidebar-menu" aria-label="Menu quản trị">
                {ADMIN_NAV_GROUPS.map((group) => (
                    <div className="sidebar-group" key={group.label}>
                        {!collapsed && (
                            <p className="sidebar-group-label">{group.label}</p>
                        )}
                        {group.items.map((item) => (
                            <NavLink
                                key={item.path}
                                to={item.path}
                                end={item.end}
                                title={collapsed ? item.title : undefined}
                                aria-label={item.title}
                                onClick={handleNavigate}
                                className={({ isActive }) =>
                                    isActive
                                        ? "sidebar-item active"
                                        : "sidebar-item"
                                }
                            >
                                <span className="sidebar-icon">{item.icon}</span>
                                {!collapsed && (
                                    <span className="sidebar-item-label">
                                        {item.title}
                                    </span>
                                )}
                            </NavLink>
                        ))}
                    </div>
                ))}
            </nav>

            <div className="sidebar-bottom">
                <Link
                    to="/admin/profile"
                    className="sidebar-user"
                    title={collapsed ? displayName : undefined}
                    onClick={handleNavigate}
                >
                    {avatar ? (
                        <img
                            src={avatar}
                            alt=""
                            className="sidebar-user-avatar"
                        />
                    ) : (
                        <span
                            className="sidebar-user-avatar sidebar-user-avatar--fallback"
                            aria-hidden="true"
                        >
                            {initials}
                        </span>
                    )}

                    {!collapsed && (
                        <>
                            <span className="sidebar-user-info">
                                <strong>{displayName}</strong>
                                <small>{roleLabel}</small>
                            </span>
                            <ChevronRight
                                size={16}
                                aria-hidden="true"
                                className="sidebar-user-arrow"
                            />
                        </>
                    )}
                </Link>

                <button
                    type="button"
                    className="logout-btn"
                    aria-label="Đăng xuất"
                    title={collapsed ? "Đăng xuất" : undefined}
                    onClick={handleLogout}
                >
                    <LogOut size={18} aria-hidden="true" />
                    {!collapsed && <span>Đăng xuất</span>}
                </button>
            </div>
        </aside>
    );
}

export default AdminSidebar;
