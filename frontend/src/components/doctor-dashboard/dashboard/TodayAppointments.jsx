import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarX, Clock3 } from "lucide-react";
import {
  STATUS_CLASS,
  STATUS_LABEL,
} from "../../../services/appointment.service";
import DoctorPanelState from "./DoctorPanelState";

const VISIBLE_LIMIT = 8;

function statusClass(status) {
  if (!status) return "";
  return STATUS_CLASS[status] || String(status).toLowerCase().replace(/_/g, "-");
}

function statusLabel(status) {
  if (String(status || "").toUpperCase() === "EXAMINING") return "Đang khám";
  return STATUS_LABEL[status] || status;
}

function TodayAppointments({ appointments = [], loading = false }) {
  const [expanded, setExpanded] = useState(false);
  const hiddenCount = Math.max(appointments.length - VISIBLE_LIMIT, 0);
  const visibleAppointments = expanded
    ? appointments
    : appointments.slice(0, VISIBLE_LIMIT);

  return (
    <div className="doctor-card doctor-today-appointments">
      <div className="doctor-card-header">
        <div>
          <h2>Lịch hôm nay</h2>
          <p>
            {loading
              ? "Đang tải..."
              : `${appointments.length} cuộc hẹn trong ngày`}
          </p>
        </div>
        <Link to="/doctor/schedule" className="doctor-view-all">
          Xem lịch làm việc
        </Link>
      </div>

      <div
        className="doctor-appointment-list"
        id="doctor-today-appointments-list"
      >
        {loading ? (
          <DoctorPanelState loading />
        ) : appointments.length === 0 ? (
          <DoctorPanelState
            icon={CalendarX}
            title="Không có lịch hẹn hôm nay"
            description="Lịch hẹn mới sẽ xuất hiện tại đây"
          />
        ) : (
          visibleAppointments.map((item) => (
            <Link
              key={item.id}
              to={`/doctor/appointments/${item.id}${
                item.status === "CONFIRMED" ? "?exam=1" : ""
              }`}
              className="doctor-appointment-item"
            >
              <div className="doctor-appointment-time">
                <Clock3 size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>{item.start_time || "—"}</span>
              </div>

              <div className="doctor-appointment-info">
                <strong>{item.patient_name || "Bệnh nhân"}</strong>
                <span>
                  {item.booking_code || `#${item.id}`}
                  {item.reason ? ` · ${item.reason}` : ""}
                </span>
              </div>

              <span className={`doctor-status ${statusClass(item.status)}`}>
                {statusLabel(item.status)}
              </span>
            </Link>
          ))
        )}
      </div>

      {hiddenCount > 0 && (
        <button
          type="button"
          className="doctor-list-more"
          aria-expanded={expanded}
          aria-controls="doctor-today-appointments-list"
          onClick={() => setExpanded((current) => !current)}
        >
          {expanded ? "Thu gọn" : `Xem thêm ${hiddenCount} ca`}
        </button>
      )}
    </div>
  );
}

export default TodayAppointments;
