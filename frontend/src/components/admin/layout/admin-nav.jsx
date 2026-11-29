import {
    Banknote,
    Bell,
    CalendarCheck,
    CalendarClock,
    History,
    Hospital,
    Layers3,
    LayoutDashboard,
    Microscope,
    Newspaper,
    Package,
    Pill,
    Settings,
    Star,
    Stethoscope,
    Users,
} from "lucide-react";

const ICON_SIZE = 18;

/**
 * Nguồn điều hướng duy nhất cho sidebar và ô tìm kiếm của header.
 * Chỉ chứa các route đang tồn tại trong App.jsx.
 */
export const ADMIN_NAV_GROUPS = [
    {
        label: "Tổng quan",
        items: [
            {
                title: "Dashboard",
                path: "/admin",
                end: true,
                icon: <LayoutDashboard size={ICON_SIZE} aria-hidden="true" />,
            },
        ],
    },
    {
        label: "Quản lý",
        items: [
            {
                title: "Bác sĩ",
                path: "/admin/doctors",
                icon: <Stethoscope size={ICON_SIZE} aria-hidden="true" />,
            },
            {
                title: "Phòng khám",
                path: "/admin/clinics",
                icon: <Hospital size={ICON_SIZE} aria-hidden="true" />,
            },
            {
                title: "Chuyên khoa",
                path: "/admin/specialties",
                icon: <Layers3 size={ICON_SIZE} aria-hidden="true" />,
            },
            {
                title: "Thuốc",
                path: "/admin/medicines",
                icon: <Pill size={ICON_SIZE} aria-hidden="true" />,
            },
            {
                title: "Kho dược",
                path: "/staff/inventory",
                icon: <Package size={ICON_SIZE} aria-hidden="true" />,
            },
            {
                title: "Cận lâm sàng",
                path: "/admin/clinical-services",
                icon: <Microscope size={ICON_SIZE} aria-hidden="true" />,
            },
            {
                title: "Lịch cận lâm sàng",
                path: "/staff/clinical/schedules",
                icon: <CalendarClock size={ICON_SIZE} aria-hidden="true" />,
            },
            {
                title: "Lịch hẹn",
                path: "/admin/appointments",
                icon: <CalendarCheck size={ICON_SIZE} aria-hidden="true" />,
            },
            {
                title: "Người dùng",
                path: "/admin/users",
                icon: <Users size={ICON_SIZE} aria-hidden="true" />,
            },
        ],
    },
    {
        label: "Nội dung",
        items: [
            {
                title: "Bài viết",
                path: "/admin/articles",
                icon: <Newspaper size={ICON_SIZE} aria-hidden="true" />,
            },
            {
                title: "Đánh giá",
                path: "/admin/reviews",
                icon: <Star size={ICON_SIZE} aria-hidden="true" />,
            },
        ],
    },
    {
        label: "Hệ thống",
        items: [
            {
                title: "Thanh toán",
                path: "/admin/payments",
                icon: <Banknote size={ICON_SIZE} aria-hidden="true" />,
            },
            {
                title: "Thông báo",
                path: "/admin/notifications",
                icon: <Bell size={ICON_SIZE} aria-hidden="true" />,
            },
            {
                title: "Nhật ký hệ thống",
                path: "/admin/audit-logs",
                icon: <History size={ICON_SIZE} aria-hidden="true" />,
            },
            {
                title: "Cài đặt",
                path: "/admin/settings",
                icon: <Settings size={ICON_SIZE} aria-hidden="true" />,
            },
        ],
    },
];

export const ADMIN_NAV_ITEMS = ADMIN_NAV_GROUPS.flatMap((group) =>
    group.items.map((item) => ({ ...item, group: group.label })),
);
