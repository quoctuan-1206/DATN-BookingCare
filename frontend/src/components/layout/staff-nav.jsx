import {
    CalendarClock,
    ClipboardList,
    LayoutDashboard,
    Package,
    UsersRound,
} from "lucide-react";

const ICON_SIZE = 18;

export const STAFF_NAV_GROUPS = [
    {
        label: "Tổng quan",
        items: [
            {
                title: "Dashboard",
                path: "/staff",
                end: true,
                icon: <LayoutDashboard size={ICON_SIZE} aria-hidden="true" />,
            },
        ],
    },
    {
        label: "Tiếp nhận",
        items: [
            {
                title: "Check-in & hàng đợi",
                path: "/staff/appointments",
                icon: <UsersRound size={ICON_SIZE} aria-hidden="true" />,
            },
        ],
    },
    {
        label: "Cận lâm sàng",
        items: [
            {
                title: "Phiếu cận lâm sàng",
                path: "/staff/clinical/orders",
                icon: <ClipboardList size={ICON_SIZE} aria-hidden="true" />,
            },
            {
                title: "Lịch cận lâm sàng",
                path: "/staff/clinical/schedules",
                icon: <CalendarClock size={ICON_SIZE} aria-hidden="true" />,
            },
        ],
    },
    {
        label: "Kho dược",
        items: [
            {
                title: "Quản lý kho",
                path: "/staff/inventory",
                icon: <Package size={ICON_SIZE} aria-hidden="true" />,
            },
        ],
    },
];
