import { STATUS_LABEL } from "../../services/appointment.service";
import { getAppointmentTone, resolveTone } from "../../utils/status-tones";

function getStatusLabel(status) {
  if (String(status || "").toUpperCase() === "EXAMINING") return "Đang khám";
  return STATUS_LABEL[status] || status || "—";
}

function StatusBadge({ status, label, tone, className = "" }) {
  const resolvedTone = tone ? resolveTone(tone) : getAppointmentTone(status);

  return (
    <span
      className={`portal-status portal-status--${resolvedTone} ${className}`.trim()}
    >
      <span className="portal-status-dot" aria-hidden="true" />
      {label || getStatusLabel(status)}
    </span>
  );
}

export default StatusBadge;
