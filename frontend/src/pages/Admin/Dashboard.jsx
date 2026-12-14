import { useEffect, useState } from "react";
import {
    CalendarCheck,
    CircleAlert,
    Hospital,
    RefreshCw,
    Stethoscope,
    Users,
} from "lucide-react";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import StatCard from "../../components/admin/dashboard/StatCard";
import QuickActions from "../../components/admin/dashboard/QuickActions";
import RecentAppointments from "../../components/admin/dashboard/RecentAppointments";
import OverviewChart from "../../components/admin/dashboard/OverviewChart";
import userService from "../../services/user.service";
import doctorService from "../../services/doctor.service";
import clinicService from "../../services/clinic.service";
import appointmentService from "../../services/appointment.service";
import { getApiErrorMessage } from "../../api/axios";

const EMPTY_STATS = {
    appointments: null,
    patients: null,
    doctors: null,
    clinics: null,
};

function Dashboard() {
    const [stats, setStats] = useState(EMPTY_STATS);
    const [status, setStatus] = useState("loading");
    const [errorMessage, setErrorMessage] = useState("");
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let alive = true;

        (async () => {
            setStatus("loading");
            setErrorMessage("");

            try {
                const [users, doctors, clinics, appointments] =
                    await Promise.all([
                        userService.getUsers({
                            role: "Patient",
                            page: 1,
                            limit: 1,
                        }),
                        doctorService.getDoctors({ page: 1, limit: 1 }),
                        clinicService.getClinics({ page: 1, limit: 1 }),
                        appointmentService.getAppointments({
                            page: 1,
                            limit: 1,
                        }),
                    ]);

                if (!alive) return;

                setStats({
                    patients:
                        users.pagination?.total ?? users.data?.length ?? null,
                    doctors:
                        doctors.pagination?.total ??
                        doctors.data?.length ??
                        null,
                    clinics:
                        clinics.pagination?.total ??
                        clinics.data?.length ??
                        null,
                    appointments:
                        appointments.pagination?.total ??
                        appointments.data?.length ??
                        null,
                });
                setStatus("success");
            } catch (error) {
                if (!alive) return;
                setStats(EMPTY_STATS);
                setStatus("error");
                setErrorMessage(
                    getApiErrorMessage(
                        error,
                        "Không tải được số liệu tổng quan.",
                    ),
                );
            }
        })();

        return () => {
            alive = false;
        };
    }, [reloadKey]);

    const loading = status === "loading";

    const cards = [
        {
            label: "Tổng lịch hẹn",
            value: stats.appointments,
            icon: <CalendarCheck size={18} strokeWidth={1.5} />,
            tone: "blue",
            emphasis: true,
            caption: "Tất cả lịch hẹn",
        },
        {
            label: "Bệnh nhân",
            value: stats.patients,
            icon: <Users size={18} strokeWidth={1.5} />,
            tone: "teal",
            caption: "Tài khoản bệnh nhân",
        },
        {
            label: "Bác sĩ",
            value: stats.doctors,
            icon: <Stethoscope size={18} strokeWidth={1.5} />,
            tone: "violet",
            caption: "Hồ sơ bác sĩ",
        },
        {
            label: "Phòng khám",
            value: stats.clinics,
            icon: <Hospital size={18} strokeWidth={1.5} />,
            tone: "amber",
            caption: "Cơ sở y tế",
        },
    ];

    return (
        <AdminLayout
            title="Tổng quan hệ thống"
            subtitle="Theo dõi hoạt động và số liệu quản trị của MediUTE."
        >
            <div className="mda-dashboard">
                {status === "error" && (
                    <div className="mda-alert" role="alert">
                        <CircleAlert size={18} aria-hidden="true" />
                        <span>{errorMessage}</span>
                        <button
                            type="button"
                            className="mda-inline-btn"
                            onClick={() => setReloadKey((key) => key + 1)}
                        >
                            <RefreshCw size={14} aria-hidden="true" />
                            Thử lại
                        </button>
                    </div>
                )}

                <section
                    className="mda-stats"
                    aria-label="Chỉ số tổng quan hệ thống"
                >
                    {cards.map((card) => (
                        <StatCard key={card.label} {...card} loading={loading} />
                    ))}
                </section>

                <OverviewChart />

                <div className="mda-bottom">
                    <RecentAppointments />
                    <QuickActions />
                </div>
            </div>
        </AdminLayout>
    );
}

export default Dashboard;
