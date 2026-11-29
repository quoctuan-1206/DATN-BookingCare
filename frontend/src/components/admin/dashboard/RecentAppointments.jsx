import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowRight,
    CalendarDays,
    CircleAlert,
    Inbox,
    RefreshCw,
} from "lucide-react";
import appointmentService, {
    STATUS_LABEL,
} from "../../../services/appointment.service";
import { getApiErrorMessage } from "../../../api/axios";

const STATUS_TONE = {
    PENDING: "warning",
    CONFIRMED: "info",
    CHECKED_IN: "amber",
    WAITING: "amber",
    CALLED: "violet",
    IN_PROGRESS: "blue",
    COMPLETED: "success",
    CANCELLED: "danger",
    NO_SHOW: "neutral",
};

function StatusBadge({ status }) {
    const label = STATUS_LABEL[status] || status || "—";
    const tone = STATUS_TONE[status] || "neutral";

    return (
        <span className={`mda-status mda-status--${tone}`}>
            <span className="mda-status-dot" aria-hidden="true" />
            {label}
        </span>
    );
}

function RecentAppointments() {
    const [appointments, setAppointments] = useState([]);
    const [status, setStatus] = useState("loading");
    const [errorMessage, setErrorMessage] = useState("");
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let alive = true;

        (async () => {
            setStatus("loading");
            setErrorMessage("");

            try {
                const result = await appointmentService.getAppointments({
                    page: 1,
                    limit: 8,
                });
                if (!alive) return;
                setAppointments(result.data || []);
                setStatus("success");
            } catch (error) {
                if (!alive) return;
                setAppointments([]);
                setErrorMessage(
                    getApiErrorMessage(
                        error,
                        "Không tải được danh sách lịch hẹn.",
                    ),
                );
                setStatus("error");
            }
        })();

        return () => {
            alive = false;
        };
    }, [reloadKey]);

    const loading = status === "loading";

    return (
        <section
            className="mda-card mda-appointments"
            aria-labelledby="recent-appointments-title"
        >
            <div className="mda-card-head">
                <div className="mda-title-wrap">
                    <span className="mda-title-icon mda-tone-blue">
                        <CalendarDays size={18} aria-hidden="true" />
                    </span>
                    <div>
                        <h2 id="recent-appointments-title">
                            Lịch hẹn gần đây
                        </h2>
                        <p>
                            {loading
                                ? "Đang tải lịch hẹn mới nhất"
                                : `${appointments.length} lịch hẹn mới nhất trên hệ thống`}
                        </p>
                    </div>
                </div>

                <Link to="/admin/appointments" className="mda-text-link">
                    Xem tất cả
                    <ArrowRight size={15} aria-hidden="true" />
                </Link>
            </div>

            <div className="mda-table-scroll">
                <table className="mda-table" aria-busy={loading || undefined}>
                    <caption className="sr-only">
                        Lịch hẹn gần đây trên hệ thống MediUTE
                    </caption>
                    <thead>
                        <tr>
                            <th scope="col">Mã lịch hẹn</th>
                            <th scope="col">Bệnh nhân</th>
                            <th scope="col">Bác sĩ</th>
                            <th scope="col">Thời gian</th>
                            <th scope="col">Phòng</th>
                            <th scope="col">Trạng thái</th>
                        </tr>
                    </thead>

                    <tbody>
                        {loading &&
                            Array.from({ length: 5 }).map((_, index) => (
                                <tr key={`skeleton-${index}`}>
                                    <td>
                                        <span className="mda-skeleton mda-skeleton-cell" />
                                    </td>
                                    <td>
                                        <span className="mda-skeleton mda-skeleton-cell mda-skeleton-cell--wide" />
                                    </td>
                                    <td>
                                        <span className="mda-skeleton mda-skeleton-cell mda-skeleton-cell--wide" />
                                    </td>
                                    <td>
                                        <span className="mda-skeleton mda-skeleton-cell" />
                                    </td>
                                    <td>
                                        <span className="mda-skeleton mda-skeleton-cell mda-skeleton-cell--short" />
                                    </td>
                                    <td>
                                        <span className="mda-skeleton mda-skeleton-badge" />
                                    </td>
                                </tr>
                            ))}

                        {status === "error" && (
                            <tr>
                                <td colSpan={6}>
                                    <div
                                        className="mda-table-state"
                                        role="alert"
                                    >
                                        <CircleAlert
                                            size={22}
                                            aria-hidden="true"
                                        />
                                        <span>{errorMessage}</span>
                                        <button
                                            type="button"
                                            className="mda-inline-btn"
                                            onClick={() =>
                                                setReloadKey(
                                                    (key) => key + 1,
                                                )
                                            }
                                        >
                                            <RefreshCw
                                                size={14}
                                                aria-hidden="true"
                                            />
                                            Thử lại
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        )}

                        {status === "success" &&
                            appointments.length === 0 && (
                                <tr>
                                    <td colSpan={6}>
                                        <div className="mda-table-state mda-table-state--empty">
                                            <Inbox
                                                size={22}
                                                aria-hidden="true"
                                            />
                                            <span>
                                                Chưa có lịch hẹn nào trong hệ
                                                thống.
                                            </span>
                                            <Link
                                                to="/admin/appointments"
                                                className="mda-inline-btn"
                                            >
                                                Đến quản lý lịch hẹn
                                            </Link>
                                        </div>
                                    </td>
                                </tr>
                            )}

                        {status === "success" &&
                            appointments.map((item) => (
                                <tr key={item.id} className="mda-table-row">
                                    <td>
                                        <span className="mda-booking-code">
                                            {item.booking_code || `#${item.id}`}
                                        </span>
                                    </td>
                                    <td>
                                        <span className="mda-cell-stack">
                                            <strong>
                                                {item.patient_name || "—"}
                                            </strong>
                                            {item.patient_phone && (
                                                <small>
                                                    {item.patient_phone}
                                                </small>
                                            )}
                                        </span>
                                    </td>
                                    <td>
                                        <span className="mda-cell-stack">
                                            <strong>
                                                {item.doctor_name || "—"}
                                            </strong>
                                            {item.specialty && (
                                                <small>{item.specialty}</small>
                                            )}
                                        </span>
                                    </td>
                                    <td>
                                        <span className="mda-cell-stack">
                                            <strong>
                                                {item.date_display ||
                                                    item.work_date ||
                                                    "—"}
                                            </strong>
                                            <small>
                                                {item.start_time
                                                    ? `${item.start_time}${
                                                          item.end_time
                                                              ? ` – ${item.end_time}`
                                                              : ""
                                                      }`
                                                    : "—"}
                                            </small>
                                        </span>
                                    </td>
                                    <td>
                                        <span className="mda-room">
                                            {item.room || "—"}
                                        </span>
                                    </td>
                                    <td>
                                        <StatusBadge status={item.status} />
                                    </td>
                                </tr>
                            ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}

export default RecentAppointments;
