import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, ClipboardClock, Layers3, PlayCircle } from "lucide-react";
import toast from "react-hot-toast";
import { Navigate } from "react-router-dom";
import ClinicalOrderWorkspace from "../../components/clinical/ClinicalOrderWorkspace";
import StaffLayout from "../../components/staff/StaffLayout";
import { getApiErrorMessage } from "../../api/axios";
import clinicalService from "../../services/clinical.service";
import { useAuth } from "../../context/auth-context";

const ALLOWED_FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "video/mp4",
  "video/webm",
];

function replaceOrder(orders, updated) {
  return orders.map((order) => order.id === updated.id ? updated : order);
}

function StaffClinical() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, total_pages: 1 });
  const [stats, setStats] = useState({ pending: 0, in_progress: 0, completed: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionPending, setActionPending] = useState(false);
  const ordersRequestRef = useRef(0);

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
      const message = getApiErrorMessage(loadError, "Không tải được danh sách phiếu cận lâm sàng");
      setError(message);
      toast.error(message);
    } finally {
      if (requestId === ordersRequestRef.current) setLoading(false);
    }
  }, []);

  const loadStats = useCallback(async () => {
    try {
      setStats(await clinicalService.getOrderStats());
    } catch (statsError) {
      toast.error(getApiErrorMessage(statsError, "Không tải được thống kê phiếu"));
    }
  }, []);

  const canLoadStats = user?.role?.name === "STAFF" || user?.role?.name === "Admin";

  useEffect(() => {
    if (!canLoadStats) return undefined;

    let cancelled = false;

    clinicalService
      .getOrderStats()
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .catch((statsError) => {
        if (!cancelled) {
          toast.error(
            getApiErrorMessage(statsError, "Không tải được thống kê phiếu"),
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [canLoadStats]);

  const changeStatus = async (orderId, status) => {
    let cancellationReason;
    if (status === "CANCELLED") {
      cancellationReason = window.prompt("Nhập lý do hủy phiếu:");
      if (cancellationReason === null) return;
      if (!cancellationReason.trim()) {
        toast.error("Vui lòng nhập lý do hủy phiếu");
        return;
      }
    }

    setActionPending(true);
    try {
      const updated = await clinicalService.updateOrderStatus(orderId, {
        status,
        ...(cancellationReason ? { cancellation_reason: cancellationReason.trim() } : {}),
      });
      setOrders((current) => replaceOrder(current, updated));
      await loadStats();
      toast.success(status === "IN_PROGRESS" ? "Đã tiếp nhận phiếu" : status === "COMPLETED" ? "Đã hoàn thành phiếu" : "Đã hủy phiếu");
    } catch (statusError) {
      toast.error(getApiErrorMessage(statusError, "Không cập nhật được trạng thái phiếu"));
    } finally {
      setActionPending(false);
    }
  };

  const saveResult = async (orderId, resultId, payload) => {
    setActionPending(true);
    try {
      const updated = await clinicalService.updateResult(orderId, resultId, payload);
      setOrders((current) => replaceOrder(current, updated));
      toast.success("Đã lưu kết quả");
    } catch (saveError) {
      toast.error(getApiErrorMessage(saveError, "Không lưu được kết quả"));
    } finally {
      setActionPending(false);
    }
  };

  const attachFile = async (orderId, file) => {
    if (file.size > 25 * 1024 * 1024) {
      toast.error("Tệp không được vượt quá 25 MB");
      return;
    }
    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      toast.error("Định dạng tệp chưa được hỗ trợ");
      return;
    }

    setActionPending(true);
    try {
      const updated = await clinicalService.uploadAttachment(orderId, file);
      setOrders((current) => replaceOrder(current, updated));
      toast.success("Đã tải tệp kết quả lên");
    } catch (uploadError) {
      toast.error(getApiErrorMessage(uploadError, "Không tải được tệp kết quả lên"));
    } finally {
      setActionPending(false);
    }
  };

  const openAttachment = async (attachment) => {
    try {
      await clinicalService.openAttachment(attachment);
    } catch (openError) {
      toast.error(getApiErrorMessage(openError, "Không mở được tệp kết quả"));
    }
  };

  const deleteAttachment = async (orderId, attachment) => {
    const confirmed = window.confirm(`Xóa tệp "${attachment.name}"?`);
    if (!confirmed) return;

    setActionPending(true);
    try {
      await clinicalService.deleteAttachment(attachment.id);
      let refreshedOrder = null;
      try {
        refreshedOrder = await clinicalService.getOrder(orderId);
      } catch {
        refreshedOrder = null;
      }
      setOrders((current) => current.map((order) => {
        if (order.id !== orderId) return order;
        if (refreshedOrder) return refreshedOrder;
        return {
          ...order,
          attachments: (order.attachments || []).filter(
            (item) => item.id !== attachment.id,
          ),
          result_file:
            order.result_file?.attachment_id === attachment.id
              ? null
              : order.result_file,
        };
      }));
      toast.success("Đã xóa tệp kết quả");
    } catch (deleteError) {
      toast.error(getApiErrorMessage(deleteError, "Không xóa được tệp kết quả"));
    } finally {
      setActionPending(false);
    }
  };

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (!["STAFF", "Admin"].includes(user.role?.name)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return (
    <StaffLayout title="Phiếu cận lâm sàng">
      <div className="clinical-page">
        <section className="clinical-page-hero">
          <div>
            <span className="clinical-eyebrow"><Layers3 size={16} /> Bàn làm việc</span>
            <h1>Phiếu cần thực hiện</h1>
            <p>Tiếp nhận, nhập kết quả và đính kèm tài liệu cho mọi dịch vụ cận lâm sàng.</p>
          </div>
        </section>

        <div className="clinical-summary-grid">
          <article className="clinical-summary-card clinical-summary-card--warning">
            <ClipboardClock size={21} /><div><strong>{stats.pending}</strong><span>Chờ tiếp nhận</span></div>
          </article>
          <article className="clinical-summary-card clinical-summary-card--info">
            <PlayCircle size={21} /><div><strong>{stats.in_progress}</strong><span>Đang thực hiện</span></div>
          </article>
          <article className="clinical-summary-card clinical-summary-card--success">
            <CheckCircle2 size={21} /><div><strong>{stats.completed}</strong><span>Đã hoàn thành</span></div>
          </article>
        </div>

        <ClinicalOrderWorkspace
          orders={orders}
          loading={loading}
          error={error}
          pagination={pagination}
          mode="staff"
          actionPending={actionPending}
          onQueryChange={loadOrders}
          onStatusChange={changeStatus}
          onSaveResult={saveResult}
          onAttach={attachFile}
          onOpenAttachment={openAttachment}
          onDeleteAttachment={deleteAttachment}
        />
      </div>
    </StaffLayout>
  );
}

export default StaffClinical;
