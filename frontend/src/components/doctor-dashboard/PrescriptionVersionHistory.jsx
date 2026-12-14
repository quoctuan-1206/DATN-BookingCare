import DoctorPrescriptionTable from "./DoctorPrescriptionTable";
import { PRESCRIPTION_STATUS_LABEL } from "../../services/prescription.service";

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN");
}

export default function PrescriptionVersionHistory({ versions = [], currentId }) {
  if (!versions.length) return null;

  return (
    <section className="prescription-history" aria-labelledby="prescription-history-title">
      <div className="prescription-history__heading">
        <div>
          <h4 id="prescription-history-title">Lịch sử phiên bản đơn thuốc</h4>
          <p>Các phiên bản cũ được giữ nguyên và không thể chỉnh sửa.</p>
        </div>
      </div>

      <ol className="prescription-history__list">
        {versions.map((version) => (
          <li
            key={version.id}
            className={`prescription-history__item${
              version.id === currentId ? " is-current" : ""
            }`}
          >
            <div className="prescription-history__item-head">
              <div>
                <strong>Phiên bản {version.version_number}</strong>
                {version.id === currentId ? (
                  <span className="prescription-history__current-badge">Hiện hành</span>
                ) : null}
              </div>
              <span
                className={`prescription-status prescription-status--${String(
                  version.status || "DRAFT",
                ).toLowerCase()}`}
              >
                {version.status_label ||
                  PRESCRIPTION_STATUS_LABEL[version.status] ||
                  version.status}
              </span>
            </div>

            <div className="prescription-history__meta">
              <span>Tạo: {formatDateTime(version.created_at)}</span>
              {version.issued_at ? (
                <span>
                  Phát hành: {formatDateTime(version.issued_at)}
                  {version.issued_by_name ? ` · ${version.issued_by_name}` : ""}
                </span>
              ) : version.status === "ISSUED" ? (
                <span>Phát hành: Không xác định (dữ liệu cũ)</span>
              ) : null}
              {version.voided_at ? (
                <span>
                  Hủy: {formatDateTime(version.voided_at)}
                  {version.voided_by_name ? ` · ${version.voided_by_name}` : ""}
                </span>
              ) : null}
            </div>

            {version.void_reason ? (
              <p className="prescription-history__reason">
                Lý do hủy: {version.void_reason}
              </p>
            ) : null}

            <DoctorPrescriptionTable
              prescription={version}
              emptyText="Không có thuốc trong phiên bản này."
            />
          </li>
        ))}
      </ol>
    </section>
  );
}
