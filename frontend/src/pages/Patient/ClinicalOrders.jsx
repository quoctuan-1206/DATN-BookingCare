import { useCallback, useEffect, useRef, useState } from "react";
import { FileCheck2, Layers3, ShieldCheck } from "lucide-react";
import { Navigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import ClinicalOrderWorkspace from "../../components/clinical/ClinicalOrderWorkspace";
import PatientLayout from "../../components/patient/PatientLayout";
import { useAuth } from "../../context/auth-context";
import { getApiErrorMessage } from "../../api/axios";
import clinicalService from "../../services/clinical.service";
import labService from "../../services/lab.service";
import paymentService from "../../services/payment.service";

function PatientClinicalOrders() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, total_pages: 1 });
  const [stats, setStats] = useState({ total: 0, completed: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openedOrder, setOpenedOrder] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const ordersRequestRef = useRef(0);
  const openedOrderId = searchParams.get("order");

  const loadOrders = useCallback(async (query) => {
    const requestId = ordersRequestRef.current + 1;
    ordersRequestRef.current = requestId;
    setLoading(true);
    setError("");
    try {
      const response = await clinicalService.getOrders(query);
      if (requestId !== ordersRequestRef.current) return;
      setOrders(response.data || []);
      setPagination(response.pagination || { total: 0, page: query.page, total_pages: 1 });
    } catch (loadError) {
      if (requestId !== ordersRequestRef.current) return;
      const message = getApiErrorMessage(loadError, "Không tải được kết quả cận lâm sàng");
      setError(message);
      toast.error(message);
    } finally {
      if (requestId === ordersRequestRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role?.name !== "Patient") return undefined;

    let cancelled = false;

    clinicalService
      .getOrderStats()
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .catch((statsError) => {
        if (!cancelled) {
          toast.error(
            getApiErrorMessage(statsError, "Không tải được thống kê cận lâm sàng"),
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user?.role?.name]);

  useEffect(() => {
    if (!openedOrderId || user?.role?.name !== "Patient") return undefined;
    let active = true;

    clinicalService
      .getOrder(openedOrderId)
      .then((order) => {
        if (active) setOpenedOrder(order);
      })
      .catch((loadError) => {
        if (!active) return;
        toast.error(
          getApiErrorMessage(loadError, "Không tải được chi tiết phiếu cận lâm sàng"),
        );
        setSearchParams((current) => {
          const next = new URLSearchParams(current);
          next.delete("order");
          return next;
        }, { replace: true });
      });

    return () => {
      active = false;
    };
  }, [openedOrderId, setSearchParams, user?.role?.name]);

  const closeOpenedOrder = () => {
    setOpenedOrder(null);
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("order");
      return next;
    }, { replace: true });
  };

  const displayedOpenedOrder =
    String(openedOrder?.id) === String(openedOrderId) ? openedOrder : null;

  const openAttachment = async (attachment) => {
    try {
      await clinicalService.openAttachment(attachment);
    } catch (openError) {
      toast.error(getApiErrorMessage(openError, "Không mở được tệp kết quả"));
    }
  };

  const openLegacyResultFile = async (order) => {
    try {
      await labService.downloadResultFile(order);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không tải được file kết quả"));
    }
  };

  const payOrder = async (orderId) => {
    try {
      const payment = await paymentService.createClinicalPaymentUrl(orderId);
      if (payment?.payment_url) window.location.assign(payment.payment_url);
      else toast.error("Không nhận được đường dẫn thanh toán");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không thể tạo đường dẫn thanh toán"));
    }
  };

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role?.name !== "Patient") return <Navigate to="/unauthorized" replace />;

  return (
    <PatientLayout>
      <div className="clinical-page clinical-page--patient">
        <section className="clinical-page-hero">
          <div>
            <span className="clinical-eyebrow"><Layers3 size={16} /> Hồ sơ của tôi</span>
            <h1>Kết quả cận lâm sàng</h1>
            <p>Theo dõi chỉ định và xem kết quả xét nghiệm, chẩn đoán hình ảnh, nội soi, điện tim.</p>
          </div>
        </section>

        <div className="clinical-summary-grid clinical-summary-grid--compact">
          <article className="clinical-summary-card">
            <Layers3 size={21} /><div><strong>{stats.total}</strong><span>Tổng số phiếu</span></div>
          </article>
          <article className="clinical-summary-card clinical-summary-card--success">
            <FileCheck2 size={21} /><div><strong>{stats.completed}</strong><span>Kết quả đã trả</span></div>
          </article>
          <article className="clinical-summary-card clinical-summary-card--info">
            <ShieldCheck size={21} /><div><strong>Riêng tư</strong><span>Chỉ bạn và nhân viên y tế</span></div>
          </article>
        </div>

        <ClinicalOrderWorkspace
          orders={orders}
          loading={loading}
          error={error}
          pagination={pagination}
          mode="patient"
          onQueryChange={loadOrders}
          onOpenAttachment={openAttachment}
          onOpenLegacyResultFile={openLegacyResultFile}
          onPay={payOrder}
          openedOrder={displayedOpenedOrder}
          onCloseOpenedOrder={closeOpenedOrder}
        />
      </div>
    </PatientLayout>
  );
}

export default PatientClinicalOrders;
