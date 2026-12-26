import { useEffect, useState } from "react";
import { Banknote, CreditCard, Pill } from "lucide-react";
import toast from "react-hot-toast";
import prescriptionService, {
  PRESCRIPTION_STATUS_LABEL,
} from "../../services/prescription.service";
import paymentService from "../../services/payment.service";
import { getApiErrorMessage } from "../../api/axios";

function PatientPrescriptionView({ medicalRecordId, hasPrescription = false }) {
  const [prescription, setPrescription] = useState(null);
  const [loading, setLoading] = useState(Boolean(hasPrescription && medicalRecordId));
  const [error, setError] = useState("");
  const [paymentStatus, setPaymentStatus] = useState(null);
  const [paying, setPaying] = useState(false);
  const [selectingCash, setSelectingCash] = useState(false);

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
          if (data?.id && data?.status === "ISSUED" && Number(data?.total_amount || 0) > 0) {
            paymentService
              .getMedicineStatus(data.id)
              .then((statusData) => {
                if (!cancelled) setPaymentStatus(statusData || null);
              })
              .catch(() => {});
          }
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

          {prescription.status === "ISSUED" && Number(prescription.total_amount || 0) > 0 && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 12,
                marginTop: 12,
                paddingTop: 12,
                borderTop: "1px solid #e5e7eb",
              }}
            >
              <div>
                <strong>Thanh toán tiền thuốc: </strong>
                {paymentStatus?.payment_status === "PAID" ? (
                  <span style={{ color: "#15803d", fontWeight: 600 }}>
                    Đã thanh toán
                    {paymentStatus?.transaction_id ? ` (GD: ${paymentStatus.transaction_id})` : ""}
                  </span>
                ) : paymentStatus?.payment_status === "REFUNDED" ? (
                  <span style={{ color: "#0369a1", fontWeight: 600 }}>Đã hoàn tiền</span>
                ) : paymentStatus?.payment_method === "CASH" ? (
                  <span style={{ color: "#b45309", fontWeight: 600 }}>
                    Chờ thanh toán tại quầy (tiền mặt)
                  </span>
                ) : (
                  <span style={{ color: "#b45309", fontWeight: 600 }}>Chưa thanh toán</span>
                )}
              </div>

              {paymentStatus?.can_pay && (
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  {paymentStatus?.payment_method !== "CASH" && (
                    <button
                      type="button"
                      className="apd-btn apd-btn--secondary"
                      style={{ marginTop: 0, display: "inline-flex", alignItems: "center", gap: 6 }}
                      disabled={selectingCash || paying}
                      onClick={async () => {
                        setSelectingCash(true);
                        try {
                          const res = await paymentService.selectMedicineCashPayment(prescription.id);
                          setPaymentStatus((prev) => ({
                            ...(prev || {}),
                            ...(res || {}),
                            payment_method: "CASH",
                            payment_status: res?.payment_status || "UNPAID",
                            can_pay: true,
                          }));
                          toast.success("Đã chọn thanh toán tại quầy. Vui lòng nộp tiền mặt khi nhận thuốc.");
                        } catch (err) {
                          toast.error(getApiErrorMessage(err, "Không thể chọn thanh toán tại quầy"));
                        } finally {
                          setSelectingCash(false);
                        }
                      }}
                    >
                      <Banknote size={16} />
                      {selectingCash ? "Đang lưu..." : "Thanh toán tại quầy"}
                    </button>
                  )}
                  <button
                    type="button"
                    className="patient-profile-save-btn"
                    style={{ marginTop: 0, display: "inline-flex", alignItems: "center", gap: 8 }}
                    disabled={paying || selectingCash}
                    onClick={async () => {
                      setPaying(true);
                      try {
                        const res = await paymentService.createMedicinePaymentUrl(prescription.id);
                        if (res?.payment_url) {
                          window.location.assign(res.payment_url);
                        } else {
                          toast.error("Không nhận được link thanh toán VNPAY");
                        }
                      } catch (err) {
                        toast.error(getApiErrorMessage(err, "Không thể tạo thanh toán đơn thuốc"));
                      } finally {
                        setPaying(false);
                      }
                    }}
                  >
                    <CreditCard size={16} />
                    {paying ? "Đang chuyển đến VNPAY..." : "Thanh toán đơn thuốc (VNPAY)"}
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default PatientPrescriptionView;
