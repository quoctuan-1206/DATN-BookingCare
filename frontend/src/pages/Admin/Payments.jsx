import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { Banknote, ChevronLeft, ChevronRight, RotateCcw, Search } from "lucide-react";
import toast from "react-hot-toast";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import StatusBadge from "../../components/ui/StatusBadge";
import paymentService from "../../services/payment.service";
import { getApiErrorMessage } from "../../api/axios";
import { useAuth } from "../../context/auth-context";

const EMPTY_FILTERS = Object.freeze({
  search: "",
  type: "ALL",
  status: "ALL",
  dateFrom: "",
  dateTo: "",
});

const STATUS_LABELS = {
  PAID: "Đã thanh toán",
  UNPAID: "Chưa thanh toán",
  REFUNDED: "Đã hoàn tiền",
  EXPIRED: "Hết hạn",
};

const STATUS_TONES = {
  PAID: "success",
  UNPAID: "warning",
  REFUNDED: "info",
  EXPIRED: "danger",
};

const SOURCE_LABELS = {
  CLINIC: "Phí khám",
  CLINICAL: "Cận lâm sàng",
};

const METHOD_LABELS = {
  VNPAY: "VNPAY",
  CASH: "Tiền mặt",
  MOMO: "MoMo",
  BANK_TRANSFER: "Chuyển khoản",
};

const currency = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

function formatMoney(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? currency.format(amount) : "—";
}

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("vi-VN");
}

function buildParams(filters, page, limit) {
  const params = { page, limit, type: filters.type, status: filters.status };
  const search = String(filters.search || "").trim();
  if (search) params.search = search;
  if (filters.dateFrom) params.dateFrom = filters.dateFrom;
  if (filters.dateTo) params.dateTo = filters.dateTo;
  return params;
}

function Payments() {
  const { user, loading: authLoading } = useAuth();
  const role = user?.role?.name || user?.role;
  const isAdmin = role === "Admin";

  const [draftFilters, setDraftFilters] = useState({ ...EMPTY_FILTERS });
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, total_pages: 0 });
  const [error, setError] = useState("");
  const [appliedKey, setAppliedKey] = useState(null);

  const params = useMemo(() => buildParams(filters, page, limit), [filters, page, limit]);
  const requestKey = JSON.stringify(params);
  const loading = isAdmin && appliedKey !== requestKey;

  useEffect(() => {
    if (!isAdmin) return undefined;
    let cancelled = false;

    paymentService
      .getTransactions(params)
      .then((result) => {
        if (cancelled) return;
        setRows(Array.isArray(result?.data) ? result.data : []);
        setPagination(result?.pagination || { total: 0, page, limit, total_pages: 0 });
        setError("");
        setAppliedKey(requestKey);
      })
      .catch((requestError) => {
        if (cancelled) return;
        const message = getApiErrorMessage(requestError, "Không tải được danh sách giao dịch");
        setError(message);
        setRows([]);
        toast.error(message);
        setAppliedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin, params, requestKey, page, limit]);

  const updateDraft = (field, value) => {
    setDraftFilters((current) => ({ ...current, [field]: value }));
  };

  const applyFilters = (event) => {
    event.preventDefault();
    setFilters({ ...draftFilters });
    setPage(1);
  };

  const clearFilters = () => {
    setDraftFilters({ ...EMPTY_FILTERS });
    setFilters({ ...EMPTY_FILTERS });
    setPage(1);
  };

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/unauthorized" replace />;

  const totalPages = Math.max(1, Number(pagination.total_pages || 1));
  const total = Number(pagination.total || 0);

  return (
    <AdminLayout title="Thanh toán">
      <div className="admin-page">
        <div className="admin-page-header">
          <div>
            <h2>Quản lý thanh toán</h2>
            <p>Theo dõi giao dịch phí khám và cận lâm sàng trên hệ thống.</p>
          </div>
          <span style={{ fontWeight: 600 }}>{total.toLocaleString("vi-VN")} giao dịch</span>
        </div>

        <div className="dashboard-card">
          <form
            onSubmit={applyFilters}
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 12,
              alignItems: "flex-end",
              padding: 16,
              borderBottom: "1px solid #e5e7eb",
            }}
          >
            <label style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 240 }}>
              <span>Tìm kiếm</span>
              <div className="admin-search" style={{ minWidth: 240 }}>
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  value={draftFilters.search}
                  onChange={(event) => updateDraft("search", event.target.value)}
                  placeholder="Mã giao dịch, tên, SĐT, email..."
                />
              </div>
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span>Loại</span>
              <select
                className="admin-input"
                value={draftFilters.type}
                onChange={(event) => updateDraft("type", event.target.value)}
              >
                <option value="ALL">Tất cả</option>
                <option value="CLINIC">Phí khám</option>
                <option value="CLINICAL">Cận lâm sàng</option>
              </select>
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span>Trạng thái</span>
              <select
                className="admin-input"
                value={draftFilters.status}
                onChange={(event) => updateDraft("status", event.target.value)}
              >
                <option value="ALL">Tất cả</option>
                <option value="PAID">Đã thanh toán</option>
                <option value="UNPAID">Chưa thanh toán</option>
                <option value="EXPIRED">Hết hạn</option>
                <option value="REFUNDED">Đã hoàn tiền</option>
              </select>
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span>Từ ngày</span>
              <input
                className="admin-input"
                type="date"
                value={draftFilters.dateFrom}
                onChange={(event) => updateDraft("dateFrom", event.target.value)}
              />
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span>Đến ngày</span>
              <input
                className="admin-input"
                type="date"
                value={draftFilters.dateTo}
                onChange={(event) => updateDraft("dateTo", event.target.value)}
              />
            </label>

            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" className="admin-btn admin-btn-primary">
                <Search size={16} /> Áp dụng
              </button>
              <button type="button" className="admin-btn admin-btn-secondary" onClick={clearFilters}>
                <RotateCcw size={16} /> Đặt lại
              </button>
            </div>
          </form>

          {error && (
            <div role="alert" style={{ padding: "12px 16px", color: "#991b1b", background: "#fee2e2" }}>
              {error}
            </div>
          )}

          <div className="table-wrapper">
            <table className="admin-table">
              <caption className="sr-only">Danh sách giao dịch thanh toán</caption>
              <thead>
                <tr>
                  <th scope="col">Mã giao dịch</th>
                  <th scope="col">Bệnh nhân</th>
                  <th scope="col">Loại</th>
                  <th scope="col">Cơ sở</th>
                  <th scope="col">Số tiền</th>
                  <th scope="col">Phương thức</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col">Thời gian</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center" }}>Đang tải giao dịch...</td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", color: "#991b1b" }}>
                      Không tải được giao dịch.
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", color: "#6b7280" }}>
                      <Banknote size={28} aria-hidden="true" style={{ display: "block", margin: "0 auto 8px" }} />
                      Không có giao dịch phù hợp.
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <strong>{row.reference}</strong>
                        {row.transaction_id && (
                          <div style={{ color: "#6b7280", fontSize: 12 }}>GD: {row.transaction_id}</div>
                        )}
                      </td>
                      <td>
                        <div>{row.patient_name || "—"}</div>
                        {(row.patient_phone || row.patient_email) && (
                          <div style={{ color: "#6b7280", fontSize: 12 }}>
                            {[row.patient_phone, row.patient_email].filter(Boolean).join(" · ")}
                          </div>
                        )}
                      </td>
                      <td>{SOURCE_LABELS[row.source] || row.source}</td>
                      <td>{row.clinic_name || "—"}</td>
                      <td>{formatMoney(row.amount)}</td>
                      <td>{METHOD_LABELS[row.payment_method] || row.payment_method || "—"}</td>
                      <td>
                        <StatusBadge
                          tone={STATUS_TONES[row.payment_status] || "neutral"}
                          label={STATUS_LABELS[row.payment_status] || row.payment_status}
                        />
                      </td>
                      <td>{formatDateTime(row.paid_at || row.created_at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              padding: 16,
              flexWrap: "wrap",
            }}
          >
            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
              Hiển thị
              <select
                className="admin-input"
                value={limit}
                onChange={(event) => {
                  setLimit(Number(event.target.value));
                  setPage(1);
                }}
              >
                <option value="20">20</option>
                <option value="50">50</option>
                <option value="100">100</option>
              </select>
            </label>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button
                type="button"
                className="admin-btn admin-btn-secondary"
                disabled={page <= 1 || loading}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft size={16} /> Trước
              </button>
              <span>Trang {page} / {totalPages}</span>
              <button
                type="button"
                className="admin-btn admin-btn-secondary"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((current) => current + 1)}
              >
                Sau <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

export default Payments;
