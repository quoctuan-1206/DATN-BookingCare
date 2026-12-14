import { useEffect, useState } from "react";
import { Pill } from "lucide-react";
import prescriptionService, {
  PRESCRIPTION_STATUS_LABEL,
} from "../../services/prescription.service";
import { getApiErrorMessage } from "../../api/axios";

function PatientPrescriptionView({ medicalRecordId, hasPrescription = false }) {
  const [prescription, setPrescription] = useState(null);
  const [loading, setLoading] = useState(Boolean(hasPrescription && medicalRecordId));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!medicalRecordId || !hasPrescription) return undefined;

    let cancelled = false;

    prescriptionService
      .getByMedicalRecordId(medicalRecordId)
      .then((data) => {
        if (!cancelled) {
          setPrescription(data);
          setError("");
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setPrescription(null);
          if (err?.response?.status !== 404) {
            setError(getApiErrorMessage(err, "Không tải được đơn thuốc"));
          }
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [medicalRecordId, hasPrescription]);

  return (
    <div className="detail-card patient-prescription-card">
      <h2>
        <Pill size={20} style={{ verticalAlign: "middle", marginRight: 8 }} />
        Đơn thuốc
      </h2>

      {loading ? (
        <p>Đang tải đơn thuốc...</p>
      ) : error ? (
        <p className="patient-muted">{error}</p>
      ) : !hasPrescription || !prescription ? (
        <p className="patient-muted">
          Bác sĩ chưa kê đơn thuốc cho lần khám này.
        </p>
      ) : (
        <>
          <div className="patient-prescription-status">
            <span
              className={`prescription-status prescription-status--${String(
                prescription.status || "ISSUED",
              ).toLowerCase()}`}
            >
              {prescription.status_label ||
                PRESCRIPTION_STATUS_LABEL[prescription.status] ||
                prescription.status}
            </span>
            {prescription.version_number ? (
              <span>Phiên bản {prescription.version_number}</span>
            ) : null}
            {prescription.status === "ISSUED" ? (
              <span>
                Phát hành:{" "}
                {prescription.issued_at
                  ? new Date(prescription.issued_at).toLocaleString("vi-VN")
                  : "Không xác định (dữ liệu cũ)"}
              </span>
            ) : null}
            {prescription.status === "VOIDED" ? (
              <span>
                Hủy:{" "}
                {prescription.voided_at
                  ? new Date(prescription.voided_at).toLocaleString("vi-VN")
                  : "—"}
              </span>
            ) : null}
          </div>
          {prescription.status === "VOIDED" && prescription.void_reason ? (
            <p className="patient-muted">Lý do hủy: {prescription.void_reason}</p>
          ) : null}

          <div className="patient-prescription-table-wrap">
            <table className="patient-prescription-table">
              <thead>
                <tr>
                  <th>Thuốc</th>
                  <th>Số lượng</th>
                  <th>Liều dùng</th>
                  <th>Hướng dẫn</th>
                </tr>
              </thead>
              <tbody>
                {prescription.items.map((item) => (
                  <tr key={item.id || `${item.medicine_id}-${item.dosage}`}>
                    <td>{item.medicine_name}</td>
                    <td>
                      {item.quantity}
                      {item.unit ? ` ${item.unit}` : ""}
                    </td>
                    <td>{item.dosage || "—"}</td>
                    <td>{item.instruction || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {prescription.note && (
            <p className="patient-prescription-note">
              <strong>Ghi chú đơn:</strong> {prescription.note}
            </p>
          )}

          <p className="patient-prescription-total">
            Tổng tiền thuốc:{" "}
            <strong>
              {Number(prescription.total_amount || 0).toLocaleString("vi-VN")} đ
            </strong>
          </p>
        </>
      )}
    </div>
  );
}

export default PatientPrescriptionView;
