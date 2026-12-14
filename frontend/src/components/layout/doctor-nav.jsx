import {
    Bell,
    CalendarCheck,
    CalendarDays,
    ClipboardPlus,
    Clock3,
    FlaskConical,
    LayoutDashboard,
    Pill,
    Star,
    UserRound,
} from "lucide-react";

const ICON_SIZE = 18;

export const DOCTOR_NAV_GROUPS = [
    {
        label: "Tổng quan",
        items: [
            {
                title: "Dashboard",
                path: "/doctor",
                end: true,
                icon: <LayoutDashboard size={ICON_SIZE} strokeWidth={1.5} aria-hidden="true" />,
            },
        ],
    },
    {
        label: "Lịch & bệnh nhân",
        items: [
            {
                title: "Lịch hôm nay",
                path: "/doctor/schedule",
                icon: <CalendarDays size={ICON_SIZE} strokeWidth={1.5} aria-hidden="true" />,
            },
            {
                title: "Lịch hẹn",
                path: "/doctor/appointments",
                icon: <CalendarCheck size={ICON_SIZE} strokeWidth={1.5} aria-hidden="true" />,
            },
            {
                title: "Hồ sơ bệnh án",
                path: "/doctor/medical-records",
                icon: <ClipboardPlus size={ICON_SIZE} strokeWidth={1.5} aria-hidden="true" />,
            },
            {
                title: "Lịch làm việc",
                path: "/doctor/working-schedule",
                icon: <Clock3 size={ICON_SIZE} strokeWidth={1.5} aria-hidden="true" />,
            },
        ],
    },
    {
        label: "Chuyên môn",
        items: [
            {
                title: "Đơn thuốc",
                path: "/doctor/prescriptions",
                icon: <Pill size={ICON_SIZE} strokeWidth={1.5} aria-hidden="true" />,
            },
            {
                title: "Cận lâm sàng",
                path: "/doctor/clinical",
                icon: <FlaskConical size={ICON_SIZE} strokeWidth={1.5} aria-hidden="true" />,
            },
            {
                title: "Đánh giá",
                path: "/doctor/reviews",
                icon: <Star size={ICON_SIZE} strokeWidth={1.5} aria-hidden="true" />,
            },
        ],
    },
    {
        label: "Hệ thống",
        items: [
            {
                title: "Thông báo",
                path: "/doctor/notifications",
                icon: <Bell size={ICON_SIZE} strokeWidth={1.5} aria-hidden="true" />,
            },
            {
                title: "Hồ sơ",
                path: "/doctor/profile",
                icon: <UserRound size={ICON_SIZE} strokeWidth={1.5} aria-hidden="true" />,
            },
        ],
    },
];
