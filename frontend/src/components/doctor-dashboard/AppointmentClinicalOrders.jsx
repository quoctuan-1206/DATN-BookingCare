import { useEffect, useState } from "react";
import { CalendarClock, ClipboardPlus, ExternalLink, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { getApiErrorMessage } from "../../api/axios";
import clinicalService from "../../services/clinical.service";
import ClinicalOrderFormModal from "../clinical/ClinicalOrderFormModal";
import ClinicalStatusBadge from "../clinical/ClinicalStatusBadge";
import { ClinicalTypeIcon } from "../clinical/ClinicalOrderWorkspace";
import CollapseToggle from "./CollapseToggle";
import {
  CLINICAL_TYPE_LABEL,
  formatClinicalDate,
  formatClinicalPrice,
} from "../clinical/clinical.constants";

function getOrderAmount(order) {
  if (order.payment?.amount != null) return Number(order.payment.amount);
  return (order.results || []).reduce((sum, item) => sum + Number(item.price || 0), 0);
}

const CLINICAL_PAYMENT_LABEL = {
  PAID: "Đã thanh toán",
  UNPAID: "Chờ thanh toán",
  EXPIRED: "Hết hạn",
  FAILED: "Thất bại",
  REFUNDED: "Đã hoàn tiền",
};

function serviceNames(order) {
  return (order.results || [])
    .map((item) => item.test_name || item.service_name)
    .filter(Boolean)
    .join(", ");
}

function AppointmentClinicalOrders({
  appointment,
  onOrdersChange,
  highlightOrderIds = [],
}) {
  const appointmentId = appointment?.id;
  const highlightedOrderIds = new Set(
    (Array.isArray(highlightOrderIds) ? highlightOrderIds : []).map(Number),
  );
  const [orders, setOrders] = useState([]);
  const [services, setServices] = useState([]);
  const [loadedKey, setLoadedKey] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [expanded, setExpanded] = useState(true);

  const requestKey = appointmentId ? `${appointmentId}|${reloadToken}` : null;
  // Chỉ loading khi có appointment và dữ liệu của key hiện tại chưa được áp dụng.
  const loading = Boolean(appointmentId) && loadedKey !== requestKey;

  useEffect(() => {
    if (!appointmentId) return undefined;

    let cancelled = false;

    Promise.all([
      clinicalService.getServices({ page: 1, limit: 100, is_active: true }),
      clinicalService.getOrders({
        appointment_id: appointmentId,
        page: 1,
        limit: 100,
      }),
    ])
      .then(([serviceResult, orderResult]) => {
        if (cancelled) return;
        const loadedOrders = orderResult.data || [];
        setServices(serviceResult.data || []);
        setOrders(loadedOrders);
        setError("");
        onOrdersChange?.({ appointmentId, orders: loadedOrders });
        setLoadedKey(requestKey);
      })
      .catch((loadError) => {
        if (cancelled) return;
        setError(
          getApiErrorMessage(loadError, "Không tải được chỉ định cận lâm sàng"),
        );
        setLoadedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [appointmentId, onOrdersChange, requestKey]);

  const reload = () => setReloadToken((token) => token + 1);

  const createOrder = async (payload) => {
    setSubmitting(true);
    try {
      await clinicalService.createOrder(payload);
      setReloadToken((token) => token + 1);
      setShowForm(false);
      toast.success("Đã tạo chỉ định cận lâm sàng");
    } catch (createError) {
      toast.error(
        getApiErrorMessage(createError, "Không tạo được chỉ định cận lâm sàng"),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const canCreate =
    ["CONFIRMED", "IN_PROGRESS"].includes(appointment.status) &&
    services.length > 0;
  const incompleteOrderCount = orders.filter((order) =>
    ["PENDING", "IN_PROGRESS"].includes(order.status),
  ).length;
  const activeOrders = orders.filter((order) => order.status !== "CANCELLED");
  const clinicalTotal = activeOrders.reduce((sum, order) => sum + getOrderAmount(order), 0);
  const unpaidClinicalTotal = activeOrders
    .filter((order) => ["UNPAID", "EXPIRED"].includes(order.payment?.status))
    .reduce((sum, order) => sum + getOrderAmount(order), 0);
  const consultationFee = Number(appointment?.consultation_fee || 0);
  const grandTotal = consultationFee + clinicalTotal;

  return (
    <>
      <section className="doctor-card doctor-clinical-orders">
        <div className="doctor-card-header doctor-clinical-orders__header">
          <div>
            <h3>Chỉ định cận lâm sàng</h3>
            <p>Chỉ định xét nghiệm, X-quang, siêu âm, nội soi hoặc điện tim cho buổi khám này.</p>
          </div>
          <div className="doctor-clinical-orders__actions">
            {expanded && (
              <button
                type="button"
                className="clinical-button clinical-button--primary"
                disabled={loading || !canCreate}
                onClick={() => setShowForm(true)}
              >
                <Plus size={17} /> Thêm chỉ định
              </button>
            )}
            <CollapseToggle
              expanded={expanded}
              label="chỉ định cận lâm sàng"
              onToggle={() => setExpanded((value) => !value)}
            />
          </div>
        </div>

        <div className="doctor-collapsible-content" hidden={!expanded}>
          {highlightedOrderIds.size > 0 &&
            orders.some((order) => highlightedOrderIds.has(Number(order.id))) && (
              <p className="doctor-appointment-action-note" role="status">
                Kết quả cận lâm sàng đã sẵn sàng. Các phiếu được đánh dấu bên dưới.
              </p>
            )}
          {incompleteOrderCount > 0 && (
            <p className="doctor-appointment-action-note" role="status">
              Đang chờ kết quả cận lâm sàng. Còn {incompleteOrderCount} phiếu chưa hoàn tất.{" "}
              <button type="button" onClick={reload} disabled={loading}>
                Làm mới trạng thái
              </button>
            </p>
          )}
          {loading ? (
          <div className="doctor-clinical-orders__state">Đang tải chỉ định...</div>
        ) : error ? (
          <div className="doctor-clinical-orders__state doctor-clinical-orders__state--error">
            <span>{error}</span>
            <button type="button" onClick={reload}>Thử lại</button>
          </div>
        ) : orders.length === 0 ? (
          <div className="doctor-clinical-orders__empty">
            <ClipboardPlus size={28} />
            <div>
              <strong>Chưa có chỉ định</strong>
              <p>
                {services.length > 0
                  ? "Bác sĩ có thể tạo chỉ định ngay trong quá trình khám."
                  : "Chưa có dịch vụ cận lâm sàng đang hoạt động."}
              </p>
            </div>
          </div>
        ) : (
          <div className="doctor-clinical-orders__list">
            {orders.map((order) => (
              <Link
                className="doctor-clinical-order"
                key={order.id}
                style={
                  highlightedOrderIds.has(Number(order.id))
                    ? { outline: "2px solid #2E8B57", outlineOffset: "2px" }
                    : undefined
                }
                to={`/doctor/clinical?orderId=${order.id}`}
                aria-label={`Xem chi tiết phiếu chỉ định ${serviceNames(order) || `#${order.id}`}`}
              >
                <div className={`clinical-type-mark clinical-type-mark--${order.service_type.toLowerCase()}`}>
                  <ClinicalTypeIcon type={order.service_type} size={19} />
                </div>
                <div className="doctor-clinical-order__content">
                  <div className="doctor-clinical-order__top">
                    <div>
                      <span>{CLINICAL_TYPE_LABEL[order.service_type] || order.service_type}</span>
                      <strong>{serviceNames(order) || `Phiếu #${order.id}`}</strong>
                    </div>
                    <ClinicalStatusBadge status={order.status} />
                  </div>
                  <p>{order.indication || "Chưa có nội dung chỉ định."}</p>
                  <small>
                    <CalendarClock size={14} /> Tạo lúc {formatClinicalDate(order.ordered_at, true)}
                    {" · "}
                    <strong>{formatClinicalPrice(getOrderAmount(order))}</strong>
                    {order.payment?.status && (
                      <>
                        {" · "}
                        <span style={{ color: order.payment.status === "PAID" ? "#15803d" : "#b45309", fontWeight: 600 }}>
                          {CLINICAL_PAYMENT_LABEL[order.payment.status] || order.payment.status}
                        </span>
                      </>
                    )}
                  </small>
                </div>
              </Link>
            ))}
          </div>
        )}

        {activeOrders.length > 0 && (
          <div
            style={{
              marginTop: 12,
              padding: "12px 14px",
              borderRadius: 10,
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              display: "grid",
              gap: 6,
              fontSize: 14,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Phí khám</span>
              <strong>{formatClinicalPrice(consultationFee)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Dịch vụ cận lâm sàng ({activeOrders.length} phiếu)</span>
              <strong>{formatClinicalPrice(clinicalTotal)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid #e2e8f0", paddingTop: 6 }}>
              <strong>Tổng chi phí cập nhật</strong>
              <strong style={{ color: "#0f766e" }}>{formatClinicalPrice(grandTotal)}</strong>
            </div>
            {unpaidClinicalTotal > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", color: "#b45309", fontSize: 13 }}>
                <span>Cận lâm sàng chờ bệnh nhân thanh toán</span>
                <strong>{formatClinicalPrice(unpaidClinicalTotal)}</strong>
              </div>
            )}
          </div>
        )}

        {orders.length > 0 && (
          <Link className="doctor-clinical-orders__link" to="/doctor/clinical">
            Quản lý tất cả phiếu <ExternalLink size={15} />
          </Link>
          )}
        </div>
      </section>

      {showForm && (
        <ClinicalOrderFormModal
          appointments={[appointment]}
          fixedAppointment={appointment}
          services={services}
          submitting={submitting}
          onClose={() => {
            if (!submitting) setShowForm(false);
          }}
          onSubmit={createOrder}
        />
      )}
    </>
  );
}

export default AppointmentClinicalOrders;
