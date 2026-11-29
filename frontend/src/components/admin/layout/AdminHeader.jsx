import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    ChevronDown,
    LogOut,
    Menu,
    Search,
    Settings,
    UserCircle,
    X,
} from "lucide-react";
import toast from "react-hot-toast";
import NotificationBell from "../../common/NotificationBell/NotificationBell";
import { useAuth } from "../../../context/auth-context";
import { resolveMediaUrl } from "../../../utils/media";
import { ADMIN_NAV_ITEMS } from "./admin-nav";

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

function AdminHeader({ title, subtitle, onMenuClick }) {
    const [showMenu, setShowMenu] = useState(false);
    const [query, setQuery] = useState("");
    const [searchOpen, setSearchOpen] = useState(false);
    const searchRef = useRef(null);
    const userRef = useRef(null);
    const navigate = useNavigate();
    const { user, logout } = useAuth();

    const displayName = getDisplayName(user);
    const roleLabel = ROLE_LABELS[user?.role?.name] || "Quản trị viên";
    const avatar = resolveMediaUrl(user?.avatar);
    const initials = displayName.charAt(0).toUpperCase();

    const results = useMemo(() => {
        const keyword = query.trim().toLowerCase();
        if (!keyword) return [];
        return ADMIN_NAV_ITEMS.filter((item) => {
            return (
                item.title.toLowerCase().includes(keyword) ||
                item.path.toLowerCase().includes(keyword)
            );
        }).slice(0, 6);
    }, [query]);

    useEffect(() => {
        const onPointerDown = (event) => {
            if (!searchRef.current?.contains(event.target)) {
                setSearchOpen(false);
            }
            if (!userRef.current?.contains(event.target)) {
                setShowMenu(false);
            }
        };
        const onKeyDown = (event) => {
            if (event.key === "Escape") {
                setSearchOpen(false);
                setShowMenu(false);
            }
        };

        document.addEventListener("mousedown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("mousedown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, []);

    const goToResult = (path) => {
        navigate(path);
        setQuery("");
        setSearchOpen(false);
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
        <header className="admin-header">
            <div className="admin-header-left">
                <button
                    type="button"
                    className="admin-menu-trigger"
                    aria-label="Mở menu quản trị"
                    aria-controls="admin-sidebar"
                    onClick={onMenuClick}
                >
                    <Menu size={20} aria-hidden="true" />
                </button>

                <div className="admin-header-titles">
                    <nav className="admin-breadcrumb" aria-label="Breadcrumb">
                        <Link to="/admin">Quản trị</Link>
                        <span aria-hidden="true">/</span>
                        <span aria-current="page">{title}</span>
                    </nav>
                    <h1>{title}</h1>
                    {subtitle && (
                        <p className="admin-header-subtitle">{subtitle}</p>
                    )}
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
                        placeholder="Tìm trang quản trị..."
                        aria-label="Tìm trang quản trị"
                        aria-autocomplete="list"
                        aria-haspopup="listbox"
                        aria-expanded={searchOpen && Boolean(query.trim())}
                        aria-controls="admin-search-results"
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
                            id="admin-search-results"
                            role={results.length > 0 ? "listbox" : undefined}
                            aria-label={
                                results.length > 0
                                    ? "Trang quản trị phù hợp"
                                    : undefined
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

                <NotificationBell
                    viewAllTo="/admin/notifications"
                    buttonClassName="admin-notification"
                />

                <div className="admin-user" ref={userRef}>
                    <button
                        type="button"
                        className="admin-user-btn"
                        aria-haspopup="menu"
                        aria-expanded={showMenu}
                        onClick={() => setShowMenu((current) => !current)}
                    >
                        {avatar ? (
                            <img src={avatar} alt="" />
                        ) : (
                            <span className="admin-user-avatar-fallback">
                                {initials}
                            </span>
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

                    {showMenu && (
                        <div className="admin-dropdown" role="menu">
                            <Link
                                to="/admin/profile"
                                role="menuitem"
                                onClick={() => setShowMenu(false)}
                            >
                                <UserCircle size={16} aria-hidden="true" />
                                Hồ sơ
                            </Link>
                            <Link
                                to="/admin/settings"
                                role="menuitem"
                                onClick={() => setShowMenu(false)}
                            >
                                <Settings size={16} aria-hidden="true" />
                                Cài đặt
                            </Link>
                            <button
                                type="button"
                                role="menuitem"
                                onClick={handleLogout}
                            >
                                <LogOut size={16} aria-hidden="true" />
                                Đăng xuất
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
}

export default AdminHeader;
