import { useEffect, useState } from "react";
import { Download, Eye, FileText } from "lucide-react";
import toast from "react-hot-toast";
import DoctorLayout from "../../components/doctor-dashboard/layout/DoctorLayout";
import appointmentService from "../../services/appointment.service";
import clinicalService from "../../services/clinical.service";
import labService, { LAB_STATUS_LABEL } from "../../services/lab.service";
import { getApiErrorMessage } from "../../api/axios";
import {
  getMeasurementEntries,
  hasDisplayValue,
  hasResultContent,
  shouldShowLegacyResultFile,
} from "../../utils/clinical-result";

function ResultCard({ result }) {
  const measurements = getMeasurementEntries(result.measurements);
  const resultDate = result.updated_at || result.created_at;

  return (
    <section className="doctor-card" style={{ marginTop: 12 }}>
      <strong>{result.test_name || result.service_name || "Kết quả"}</strong>
      {hasDisplayValue(result.result) && <p>{result.result}</p>}
      {hasDisplayValue(result.unit) && (
        <p><small>Đơn vị:</small> {result.unit}</p>
      )}
      {hasDisplayValue(result.reference_range) && (
        <p><small>Khoảng tham chiếu:</small> {result.reference_range}</p>
      )}
      {hasDisplayValue(result.findings) && (
        <p><small>Mô tả:</small> {result.findings}</p>
      )}
      {measurements.length > 0 && (
        <div className="clinical-measurements">
          {measurements.map((measurement) => (
            <span key={measurement.key}>
              <small>{measurement.label}</small>
              <strong>{measurement.value}</strong>
            </span>
          ))}
        </div>
      )}
      {hasDisplayValue(result.conclusion) && (
        <p><small>Kết luận:</small> {result.conclusion}</p>
      )}
      {hasDisplayValue(result.note) && (
        <p><small>Ghi chú:</small> {result.note}</p>
      )}
      {hasDisplayValue(resultDate) && (
        <p><small>Cập nhật:</small> {new Date(resultDate).toLocaleString("vi-VN")}</p>
      )}
    </section>
  );
}

function LabOrders() {
  const [appointments, setAppointments] = useState([]);
  const [tests, setTests] = useState([]);
  const [orders, setOrders] = useState([]);
  const [appointmentId, setAppointmentId] = useState("");
  const [testIds, setTestIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      appointmentService.getAppointments({ page: 1, limit: 100 }),
      labService.getTests({ is_active: true }),
      labService.getOrders({ page: 1, limit: 100 }),
    ])
      .then(([appointmentData, testData, orderData]) => {
        if (cancelled) return;
        setError("");
        setAppointments((appointmentData.data || []).filter((item) => item.status !== "CANCELLED"));
        setTests(testData || []);
        setOrders(orderData.data || []);
      })
      .catch((loadError) => {
        if (cancelled) return;
        const message = getApiErrorMessage(loadError, "Không tải được dữ liệu xét nghiệm");
        setError(message);
        toast.error(message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const reload = () => {
    setLoading(true);
    setReloadToken((token) => token + 1);
  };

  const downloadResultFile = async (order) => {
    try {
      await labService.downloadResultFile(order);
    } catch (downloadError) {
      toast.error(getApiErrorMessage(downloadError, "Không tải được file kết quả"));
    }
  };

  const openAttachment = async (attachment) => {
    try {
      await clinicalService.openAttachment(attachment);
    } catch (openError) {
      toast.error(getApiErrorMessage(openError, "Không mở được tệp kết quả"));
    }
  };

  const toggleTest = (id) => {
    setTestIds((current) => current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id]);
  };

  const createOrder = async (event) => {
    event.preventDefault();
    if (!appointmentId || testIds.length === 0) {
      toast.error("Vui lòng chọn lịch khám và ít nhất một xét nghiệm");
      return;
    }
    setSaving(true);
    try {
      await labService.createOrder({ appointment_id: Number(appointmentId), test_ids: testIds });
      setAppointmentId("");
      setTestIds([]);
      toast.success("Đã tạo chỉ định xét nghiệm");
      setReloadToken((token) => token + 1);
    } catch (createError) {
      toast.error(getApiErrorMessage(createError, "Không tạo được chỉ định xét nghiệm"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <DoctorLayout title="Xét nghiệm">
      <div className="doctor-page">
        <div className="doctor-card" style={{ marginBottom: 20 }}>
          <h3>Chỉ định xét nghiệm</h3>
          <form className="admin-form" onSubmit={createOrder} style={{ marginTop: 16 }}>
            <div className="admin-form-group">
              <label>Lịch khám</label>
              <select className="admin-select" value={appointmentId} onChange={(event) => setAppointmentId(event.target.value)} required>
                <option value="">Chọn lịch khám...</option>
                {appointments.map((item) => <option key={item.id} value={item.id}>{item.booking_code} · {item.patient_name} · {item.date_display}</option>)}
              </select>
            </div>
            <div className="admin-form-group">
              <label>Danh mục xét nghiệm</label>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
                {tests.map((test) => <label key={test.id} style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={testIds.includes(test.id)} onChange={() => toggleTest(test.id)} /><span>{test.name} ({Number(test.price).toLocaleString("vi-VN")} đ)</span></label>)}
              </div>
            </div>
            <div className="admin-form-actions">
              <button className="admin-btn admin-btn-primary" disabled={saving}>
                {saving ? "Đang tạo..." : "Tạo chỉ định"}
              </button>
            </div>
          </form>
        </div>

        <div className="doctor-card">
          <h3 style={{ marginBottom: 16 }}>Các phiếu đã chỉ định</h3>
          {loading ? (
            <p>Đang tải dữ liệu xét nghiệm...</p>
          ) : error ? (
            <div>
              <p>{error}</p>
              <button type="button" className="admin-btn admin-btn-secondary" onClick={reload}>
                Thử lại
              </button>
            </div>
          ) : orders.length === 0 ? (
            <p>Chưa có phiếu xét nghiệm.</p>
          ) : orders.map((order) => {
            const showLegacyFile = shouldShowLegacyResultFile(order.result_file, order.attachments);
            const hasResults = (order.results || []).some(hasResultContent);

            return (
              <section key={order.id} style={{ borderTop: "1px solid #eee", padding: "16px 0" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <strong>#{order.id} · {order.patient_name} · {order.booking_code}</strong>
                  <span>{LAB_STATUS_LABEL[order.status]}</span>
                </div>
                {order.payment && (
                  <p><small>Thanh toán:</small> {Number(order.payment.amount || 0).toLocaleString("vi-VN")} đ · {order.payment.status === "PAID" ? "Đã thanh toán" : order.payment.status === "EXPIRED" ? "Hết hạn thanh toán" : "Chưa thanh toán"}</p>
                )}
                {hasResults ? (
                  order.results.filter(hasResultContent).map((result) => (
                    <ResultCard key={result.id} result={result} />
                  ))
                ) : (
                  <p><FileText size={17} /> Chưa có kết quả được nhập.</p>
                )}
                {order.attachments?.length ? (
                  <div className="patient-lab-result-actions">
                    {order.attachments.map((attachment) => (
                      <button
                        type="button"
                        key={attachment.id}
                        className="lab-result-file-link"
                        onClick={() => openAttachment(attachment)}
                      >
                        <Eye size={17} /> {attachment.name}
                      </button>
                    ))}
                  </div>
                ) : null}
                {showLegacyFile && (
                  <button type="button" className="lab-result-file-link" onClick={() => downloadResultFile(order)}>
                    <Download size={17} /> Tải file kết quả: {order.result_file.name}
                  </button>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </DoctorLayout>
  );
}

export default LabOrders;
