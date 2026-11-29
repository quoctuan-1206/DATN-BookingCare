import { Link, NavLink, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
    Menu,
    LayoutDashboard,
    CalendarDays,
    CalendarCheck,
    ClipboardPlus,
    Clock3,
    Pill,
    FlaskConical,
    Star,
    UserRound,
    Bell,
    LogOut,
} from "lucide-react";
import { useAuth } from "../../../context/auth-context";

function DoctorSidebar({ collapsed, setCollapsed }) {
    const navigate = useNavigate();
    const { logout } = useAuth();

    const menus = [
        {
            title: "Dashboard",
            path: "/doctor",
            icon: <LayoutDashboard size={18} />,
        },
        {
            title: "Lịch hôm nay",
            path: "/doctor/schedule",
            icon: <CalendarDays size={18} />,
        },
        {
            title: "Lịch hẹn",
            path: "/doctor/appointments",
            icon: <CalendarCheck size={18} />,
        },
        {
            title: "Hồ sơ bệnh án",
            path: "/doctor/medical-records",
            icon: <ClipboardPlus size={18} />,
        },
        {
            title: "Lịch làm việc",
            path: "/doctor/working-schedule",
            icon: <Clock3 size={18} />,
        },
        {
            title: "Đơn thuốc",
            path: "/doctor/prescriptions",
            icon: <Pill size={18} />,
        },
        {
            title: "Cận lâm sàng",
            path: "/doctor/clinical",
            icon: <FlaskConical size={18} />,
        },
        {
            title: "Đánh giá",
            path: "/doctor/reviews",
            icon: <Star size={18} />,
        },
        {
            title: "Thông báo",
            path: "/doctor/notifications",
            icon: <Bell size={18} />,
        },
        {
            title: "Hồ sơ",
            path: "/doctor/profile",
            icon: <UserRound size={18} />,
        },
    ];

    return (
        <aside
            className={
                collapsed ? "doctor-sidebar collapsed" : "doctor-sidebar"
            }
        >
            <div className="doctor-sidebar-top">
                <Link to="/doctor" className="doctor-sidebar-logo">
                    {collapsed ? "MU" : "MediUTE"}
                </Link>

                <button
                    type="button"
                    className="doctor-sidebar-toggle"
                    aria-label={collapsed ? "Mở rộng menu bác sĩ" : "Thu gọn menu bác sĩ"}
                    aria-expanded={!collapsed}
                    onClick={() => setCollapsed(!collapsed)}
                >
                    <Menu size={18} aria-hidden="true" />
                </button>
            </div>

            <nav className="doctor-sidebar-menu">
                {menus.map((item) => (
                    <NavLink
                        key={item.path}
                        to={item.path}
                        end={item.path === "/doctor"}
                        aria-label={item.title}
                        title={collapsed ? item.title : undefined}
                        className={({ isActive }) =>
                            isActive
                                ? "doctor-sidebar-item active"
                                : "doctor-sidebar-item"
                        }
                    >
                        <span className="doctor-sidebar-icon">{item.icon}</span>
                        {!collapsed && <span>{item.title}</span>}
                    </NavLink>
                ))}
            </nav>

            <div className="doctor-sidebar-bottom">
                <button
                    type="button"
                    className="doctor-logout-btn"
                    aria-label="Đăng xuất"
                    onClick={async () => {
                        await logout();
                        toast.success("Đã đăng xuất");
                        navigate("/login");
                    }}
                >
                    <LogOut size={18} />
                    {!collapsed && <span>Đăng xuất</span>}
                </button>
            </div>
        </aside>
    );
}

export default DoctorSidebar;
