import { NavLink, useLocation } from "react-router-dom";

const items = [
  { to: "/", label: "Trang chủ", end: true },
  { to: "/specialties", label: "Chuyên khoa" },
  { to: "/doctors", label: "Bác sĩ" },
  { to: "/clinics", label: "Cơ sở y tế" },
  { to: "/doctors?intent=booking", label: "Đặt lịch", booking: true, end: true },
  { to: "/clinical-services", label: "Cận lâm sàng" },
  { to: "/articles", label: "Bài viết" },
  { to: "/help", label: "Hướng dẫn" },
];

function Navigation({ onNavigate }) {
  const location = useLocation();
  const isBookingIntent =
    location.pathname === "/doctors" &&
    new URLSearchParams(location.search).get("intent") === "booking";

  return (
    <nav className="navigation" aria-label="Điều hướng chính">
      <ul>
        {items.map(({ to, label, end, booking }) => (
          <li key={`${to}-${label}`}>
            <NavLink
              to={to}
              end={end}
              onClick={onNavigate}
              className={({ isActive }) => {
                if (booking) return isBookingIntent ? "is-active" : undefined;
                if (to === "/doctors" && isBookingIntent) return undefined;
                return isActive ? "is-active" : undefined;
              }}
            >
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default Navigation;
