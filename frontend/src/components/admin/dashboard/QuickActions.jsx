import { Link } from "react-router-dom";
import {
    Activity,
    ArrowUpRight,
    CalendarCheck,
    Hospital,
    Newspaper,
    Stethoscope,
    Users,
    Zap,
} from "lucide-react";

const ACTIONS = [
    {
        title: "Quản lý lịch hẹn",
        path: "/admin/appointments",
        icon: <CalendarCheck size={21} aria-hidden="true" />,
        tone: "blue",
    },
    {
        title: "Quản lý bệnh nhân",
        path: "/admin/users",
        icon: <Users size={21} aria-hidden="true" />,
        tone: "teal",
    },
    {
        title: "Quản lý bác sĩ",
        path: "/admin/doctors",
        icon: <Stethoscope size={21} aria-hidden="true" />,
        tone: "violet",
    },
    {
        title: "Quản lý phòng khám",
        path: "/admin/clinics",
        icon: <Hospital size={21} aria-hidden="true" />,
        tone: "amber",
    },
    {
        title: "Quản lý chuyên khoa",
        path: "/admin/specialties",
        icon: <Activity size={21} aria-hidden="true" />,
        tone: "rose",
    },
    {
        title: "Quản lý bài viết",
        path: "/admin/articles",
        icon: <Newspaper size={21} aria-hidden="true" />,
        tone: "cyan",
    },
];

function QuickActions() {
    return (
        <section
            className="mda-card mda-quick-actions"
            aria-labelledby="quick-actions-title"
        >
            <div className="mda-card-head">
                <div className="mda-title-wrap">
                    <span className="mda-title-icon mda-tone-amber">
                        <Zap size={18} aria-hidden="true" />
                    </span>
                    <div>
                        <h2 id="quick-actions-title">Thao tác nhanh</h2>
                        <p>Truy cập nhanh các khu vực quản trị</p>
                    </div>
                </div>
            </div>

            <div className="mda-quick-grid">
                {ACTIONS.map((action) => (
                    <Link
                        key={action.path}
                        to={action.path}
                        className={`mda-quick-link mda-tone-${action.tone}`}
                    >
                        <span className="mda-quick-icon">{action.icon}</span>
                        <span className="mda-quick-label">
                            {action.title}
                        </span>
                        <ArrowUpRight
                            size={15}
                            aria-hidden="true"
                            className="mda-quick-arrow"
                        />
                    </Link>
                ))}
            </div>
        </section>
    );
}

export default QuickActions;
