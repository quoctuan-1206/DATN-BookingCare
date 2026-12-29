import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FlaskConical,
  History,
  Pill,
  Stethoscope,
  UserRound,
} from "lucide-react";
import CollapseToggle from "./CollapseToggle";
import StatusBadge from "../ui/StatusBadge";

const SERVICE_TYPE_LABEL = {
  LAB: "Xét nghiệm",
  XRAY: "X-quang",
  ULTRASOUND: "Siêu âm",
  ENDOSCOPY: "Nội soi",
  ECG: "Điện tâm đồ",
};

const PRESCRIPTION_STATUS_LABEL = {
  DRAFT: "Đang soạn",
  ISSUED: "Đã phát hành",
  VOIDED: "Đã hủy",
};

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("vi-VN");
}

function formatTime(value) {
  if (!value) return "";
  const raw = String(value);
  const match = raw.match(/(\d{2}:\d{2})/);
  return match ? match[1] : "";
}

function buildTimeRange(start, end) {
  const s = formatTime(start);
  const e = formatTime(end);
  if (s && e) return `${s} - ${e}`;
  return s || "";
}

function buildVitals(record) {
  if (!record) return [];
  const items = [];
  if (record.blood_pressure) items.push({ label: "Huyết áp", value: `${record.blood_pressure} mmHg` });
  if (record.heart_rate != null) items.push({ label: "Nhịp tim", value: `${record.heart_rate} bpm` });
  if (record.temperature != null) items.push({ label: "Nhiệt độ", value: `${record.temperature} °C` });
  if (record.spo2 != null) items.push({ label: "SpO₂", value: `${record.spo2}%` });
  if (record.respiratory_rate != null) items.push({ label: "Nhịp thở", value: `${record.respiratory_rate} l/p` });
  if (record.weight != null) items.push({ label: "Cân nặng", value: `${record.weight} kg` });
  if (record.height != null) items.push({ label: "Chiều cao", value: `${record.height} cm` });
  return items;
}

function VisitItem({ visit, expanded, onToggle }) {
  const record = visit.medical_record;
  const vitals = buildVitals(record);
  const timeRange = buildTimeRange(visit.start_time, visit.end_time);
  const hasDetail = Boolean(
    record || visit.prescription || (visit.clinical_orders && visit.clinical_orders.length > 0) || visit.reason,
  );

  return (
    <article className={`doctor-prev-visit-item ${expanded ? "is-expanded" : ""}`}>
      <button
        type="button"
        className="doctor-prev-visit-summary"
        onClick={onToggle}
        aria-expanded={expanded}
      >
        <div className="doctor-prev-visit-summary-main">
          <div className="doctor-prev-visit-top">
            <span className="doctor-prev-visit-date">
              <CalendarDays size={14} aria-hidden="true" />
              {formatDate(visit.work_date || visit.completed_at)}
              {timeRange ? ` · ${timeRange}` : ""}
            </span>
            <span className="doctor-prev-visit-code">#{visit.booking_code}</span>
            <StatusBadge status={visit.status} />
            <span className={`doctor-prev-visit-owner ${visit.is_current_doctor ? "is-self" : ""}`}>
              {visit.is_current_doctor ? "Lần khám của bạn" : "Bác sĩ khác"}
            </span>
          </div>

          <div className="doctor-prev-visit-diagnosis">
            {record?.diagnosis ? (
              <>
                <strong>{record.diagnosis}</strong>
                {record.icd10_code ? <span className="doctor-prev-visit-icd">{record.icd10_code}</span> : null}
              </>
            ) : (
              <span className="doctor-prev-visit-muted">
                {visit.reason ? `Lý do: ${visit.reason}` : "Chưa có chẩn đoán được ghi nhận"}
              </span>
            )}
          </div>

          <div className="doctor-prev-visit-meta">
            {visit.doctor_name ? (
              <span><UserRound size={13} aria-hidden="true" /> BS. {visit.doctor_name}</span>
            ) : null}
            {visit.specialty ? (
              <span><Stethoscope size={13} aria-hidden="true" /> {visit.specialty}</span>
            ) : null}
            {visit.clinic ? (
              <span><Building2 size={13} aria-hidden="true" /> {visit.clinic}</span>
            ) : null}
            {visit.prescription?.items?.length ? (
              <span><Pill size={13} aria-hidden="true" /> {visit.prescription.items.length} thuốc</span>
            ) : null}
            {visit.clinical_orders?.length ? (
              <span><FlaskConical size={13} aria-hidden="true" /> {visit.clinical_orders.length} cận lâm sàng</span>
            ) : null}
          </div>
        </div>

        <span className="doctor-prev-visit-chevron" aria-hidden="true">
          {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </span>
      </button>

      {expanded && hasDetail && (
        <div className="doctor-prev-visit-body">
          {visit.reason && (
            <div className="doctor-prev-visit-field">
              <span>Lý do khám</span>
              <p>{visit.reason}</p>
            </div>
          )}

          {record ? (
            <div className="doctor-prev-visit-section">
              <div className="doctor-prev-visit-section-head">
                <h5>Bệnh án</h5>
                <span className="doctor-prev-visit-tag">
                  {record.status === "FINALIZED" ? "Đã xác nhận" : "Đang soạn"}
                </span>
              </div>

              {vitals.length > 0 && (
                <div className="doctor-prev-visit-vitals">
                  {vitals.map((v) => (
                    <span key={v.label} className="doctor-prev-visit-vital">
                      <small>{v.label}:</small> <strong>{v.value}</strong>
                    </span>
                  ))}
                </div>
              )}

              <div className="doctor-prev-visit-fields-grid">
                {record.symptoms && (
                  <div className="doctor-prev-visit-field">
                    <span>Triệu chứng</span>
                    <p>{record.symptoms}</p>
                  </div>
                )}
                {record.clinical_examination && (
                  <div className="doctor-prev-visit-field">
                    <span>Khám lâm sàng</span>
                    <p>{record.clinical_examination}</p>
                  </div>
                )}
                {record.diagnosis && (
                  <div className="doctor-prev-visit-field">
                    <span>Chẩn đoán chính</span>
                    <p>
                      <strong>{record.diagnosis}</strong>
                      {record.icd10_code ? ` (${record.icd10_code})` : ""}
                    </p>
                  </div>
                )}
                {record.secondary_diagnosis && (
                  <div className="doctor-prev-visit-field">
                    <span>Chẩn đoán phụ</span>
                    <p>{record.secondary_diagnosis}</p>
                  </div>
                )}
                {record.conclusion && (
                  <div className="doctor-prev-visit-field">
                    <span>Kết luận / Đánh giá</span>
                    <p>{record.conclusion}</p>
                  </div>
                )}
                {record.note && (
                  <div className="doctor-prev-visit-field">
                    <span>Lời dặn / Ghi chú</span>
                    <p>{record.note}</p>
                  </div>
                )}
                {record.follow_up_date && (
                  <div className="doctor-prev-visit-field">
                    <span>Hẹn tái khám</span>
                    <p>{formatDate(record.follow_up_date)}</p>
                  </div>
                )}
              </div>

              {record.addenda?.length > 0 && (
                <div className="doctor-prev-visit-addenda">
                  <h6>Phụ lục đính chính</h6>
                  <ul>
                    {record.addenda.map((item) => (
                      <li key={item.id}>
                        <p>{item.content}</p>
                        <small>
                          Lý do: {item.reason}
                          {item.created_by_name ? ` · ${item.created_by_name}` : ""}
                          {item.created_at ? ` · ${formatDate(item.created_at)}` : ""}
                        </small>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="doctor-prev-visit-muted">Chưa có bệnh án đã xác nhận cho lần khám này.</p>
          )}

          {visit.prescription && (
            <div className="doctor-prev-visit-section">
              <div className="doctor-prev-visit-section-head">
                <h5><Pill size={14} aria-hidden="true" /> Đơn thuốc (v{visit.prescription.version_number})</h5>
                <span className="doctor-prev-visit-tag">
                  {PRESCRIPTION_STATUS_LABEL[visit.prescription.status] || visit.prescription.status}
                </span>
              </div>
              {visit.prescription.items?.length > 0 ? (
                <div className="doctor-prev-visit-rx-wrap">
                  <table className="doctor-prev-visit-rx-table">
                    <thead>
                      <tr>
                        <th>Thuốc</th>
                        <th>SL</th>
                        <th>Liều dùng</th>
                        <th>Hướng dẫn</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visit.prescription.items.map((item) => (
                        <tr key={item.id}>
                          <td><strong>{item.name || "—"}</strong></td>
                          <td>{item.quantity} {item.unit || ""}</td>
                          <td>{item.dosage || "—"}</td>
                          <td>{item.instruction || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="doctor-prev-visit-muted">Đơn thuốc không có chi tiết thuốc.</p>
              )}
              {visit.prescription.note && (
                <p className="doctor-prev-visit-note">Ghi chú đơn thuốc: {visit.prescription.note}</p>
              )}
            </div>
          )}

          {visit.clinical_orders?.length > 0 && (
            <div className="doctor-prev-visit-section">
              <div className="doctor-prev-visit-section-head">
                <h5><FlaskConical size={14} aria-hidden="true" /> Cận lâm sàng</h5>
              </div>
              <ul className="doctor-prev-visit-orders">
                {visit.clinical_orders.map((order) => (
                  <li key={order.id}>
                    <div className="doctor-prev-visit-order-head">
                      <strong>{SERVICE_TYPE_LABEL[order.service_type] || order.service_type}</strong>
                      <StatusBadge status={order.status} />
                    </div>
                    {order.indication && <p className="doctor-prev-visit-note">Chỉ định: {order.indication}</p>}
                    {order.results?.length > 0 && (
                      <div className="doctor-prev-visit-order-results">
                        {order.results.map((res) => (
                          <div key={res.id} className="doctor-prev-visit-result-row">
                            <span className="doctor-prev-visit-result-name">{res.service_name || "Dịch vụ"}</span>
                            <span className="doctor-prev-visit-result-val">
                              {order.status === "COMPLETED" || res.result || res.conclusion || res.findings
                                ? [
                                    res.result ? `${res.result}${res.unit ? ` ${res.unit}` : ""}` : null,
                                    res.reference_range ? `(Tham chiếu: ${res.reference_range})` : null,
                                    res.conclusion || res.findings || null,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ") || "Đã có kết quả"
                                : "Chưa có kết quả"}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {visit.is_current_doctor && (
            <div className="doctor-prev-visit-footer">
              <Link
                to={`/doctor/appointments/${visit.appointment_id}`}
                className="admin-btn admin-btn-secondary admin-btn-sm"
              >
                <ExternalLink size={14} />
                Mở chi tiết lịch hẹn #{visit.booking_code}
              </Link>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function DoctorPreviousVisits({ visits = [], loading, error }) {
  const [sectionExpanded, setSectionExpanded] = useState(true);
  const [expandedId, setExpandedId] = useState(null);

  return (
    <section
      className="doctor-appointment-panel doctor-prev-visits-card"
      aria-labelledby="doctor-prev-visits-title"
    >
      <div className="doctor-appointment-panel-title">
        <span className="doctor-appointment-panel-icon" aria-hidden="true">
          <History size={18} />
        </span>
        <div className="doctor-health-record-heading">
          <h4 id="doctor-prev-visits-title">
            Lịch sử các lần khám trước
            {!loading && !error ? (
              <span className="doctor-prev-visits-count">{visits.length}</span>
            ) : null}
          </h4>
          <p>Xem lại bệnh án, đơn thuốc và cận lâm sàng từ các lượt khám trước của bệnh nhân (chỉ đọc).</p>
        </div>
        <CollapseToggle
          expanded={sectionExpanded}
          label="lịch sử các lần khám trước"
          onToggle={() => setSectionExpanded((value) => !value)}
        />
      </div>

      <div hidden={!sectionExpanded}>
        {loading ? (
          <p className="doctor-health-record-state">Đang tải lịch sử khám trước...</p>
        ) : error ? (
          <p className="doctor-health-record-state doctor-health-record-state--error" role="status">
            {error}
          </p>
        ) : visits.length === 0 ? (
          <p className="doctor-health-record-empty">
            Bệnh nhân chưa có lần khám trước nào được ghi nhận.
          </p>
        ) : (
          <div className="doctor-prev-visits-list">
            {visits.map((visit) => {
              const isOpen = expandedId === visit.appointment_id;
              return (
                <VisitItem
                  key={visit.appointment_id}
                  visit={visit}
                  expanded={isOpen}
                  onToggle={() =>
                    setExpandedId((current) =>
                      current === visit.appointment_id ? null : visit.appointment_id,
                    )
                  }
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default DoctorPreviousVisits;
