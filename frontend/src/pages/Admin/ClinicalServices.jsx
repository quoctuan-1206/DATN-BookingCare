import { useEffect, useMemo, useRef, useState } from "react";
import { Activity, CircleDollarSign, ClipboardList, Pencil, Plus, RefreshCcw, RotateCcw, Search, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import { Navigate } from "react-router-dom";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import ClinicalServiceFormModal from "../../components/clinical/ClinicalServiceFormModal";
import { ClinicalTypeIcon } from "../../components/clinical/ClinicalOrderWorkspace";
import {
  CLINICAL_BOOKING_MODES,
  CLINICAL_BOOKING_MODE_LABEL,
  CLINICAL_TYPES,
  CLINICAL_TYPE_LABEL,
  formatClinicalPrice,
} from "../../components/clinical/clinical.constants";
import { getApiErrorMessage } from "../../api/axios";
import clinicalService from "../../services/clinical.service";
import { useAuth } from "../../context/auth-context";
import { resolveMediaUrl } from "../../utils/media";
import {
  buildCatalogQuery,
  normalizeCatalogPagination,
} from "../../utils/clinical-catalog";

const PAGE_SIZE = 10;

function AdminClinicalServices() {
  const { user, loading: authLoading } = useAuth();
  const [services, setServices] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: PAGE_SIZE,
    totalPages: 1,
  });
  const [statistics, setStatistics] = useState({ total_orders: 0 });
  const [type, setType] = useState("ALL");
  const [bookingMode, setBookingMode] = useState("ALL");
  const [activity, setActivity] = useState("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const requestIdRef = useRef(0);

  const canLoad = user?.role?.name === "Admin";

  const query = useMemo(
    () =>
      buildCatalogQuery({
        page,
        limit: PAGE_SIZE,
        serviceType: type,
        bookingMode,
        isActive: activity,
        search,
      }),
    [activity, bookingMode, page, search, type],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const nextSearch = searchInput.trim();
      setSearch((current) => (current === nextSearch ? current : nextSearch));
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!canLoad) return undefined;
    let cancelled = false;
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    async function loadServices() {
      setLoading(true);
      setError("");
      // Không giữ dữ liệu của filter/page cũ trong lúc tải dữ liệu mới.
      setServices([]);

      try {
        const response = await clinicalService.getServices(query);
        if (cancelled || requestId !== requestIdRef.current) return;
        const nextPagination = normalizeCatalogPagination(response.pagination, {
          page: query.page,
          limit: query.limit,
        });
        setServices(response.data || []);
        setPagination(nextPagination);
        // Sau khi filter/mutation làm trang hiện tại vượt quá tổng trang.
        if (query.page > nextPagination.totalPages) {
          setPage(nextPagination.totalPages);
        }
      } catch (loadError) {
        if (cancelled || requestId !== requestIdRef.current) return;
        const message = getApiErrorMessage(
          loadError,
          "Không tải được danh mục cận lâm sàng",
        );
        setError(message);
        toast.error(message);
      } finally {
        if (!cancelled && requestId === requestIdRef.current) setLoading(false);
      }
    }

    loadServices();

    return () => {
      cancelled = true;
      requestIdRef.current += 1;
    };
  }, [canLoad, query, reloadToken]);

  useEffect(() => {
    if (!canLoad) return undefined;
    let cancelled = false;

    clinicalService
      .getStatistics()
      .then((stats) => {
        if (!cancelled) setStatistics(stats);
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
  }, [canLoad]);

  const openCreate = () => {
    setEditing(null);
    setShowForm(true);
  };

  const openEdit = (service) => {
    setEditing(service);
    setShowForm(true);
  };

  const saveService = async (payload) => {
    setSaving(true);
    try {
      if (editing) {
        await clinicalService.updateService(editing.id, payload);
        toast.success("Đã cập nhật dịch vụ");
      } else {
        await clinicalService.createService(payload);
        toast.success("Đã thêm dịch vụ");
        setPage(1);
      }
      setShowForm(false);
      setEditing(null);
      setReloadToken((token) => token + 1);
    } catch (saveError) {
      toast.error(getApiErrorMessage(saveError, "Không lưu được dịch vụ"));
    } finally {
      setSaving(false);
    }
  };

  const toggleActivity = async (service) => {
    setSaving(true);
    try {
      if (service.is_active) {
        await clinicalService.deactivateService(service.id);
      } else {
        await clinicalService.updateService(service.id, { is_active: true });
      }
      toast.success(service.is_active ? "Đã tạm ngừng dịch vụ" : "Đã kích hoạt dịch vụ");
      setReloadToken((token) => token + 1);
    } catch (toggleError) {
      toast.error(getApiErrorMessage(toggleError, "Không cập nhật được trạng thái dịch vụ"));
    } finally {
      setSaving(false);
    }
  };

  const resetFilters = () => {
    setSearchInput("");
    setSearch("");
    setType("ALL");
    setBookingMode("ALL");
    setActivity("ALL");
    setPage(1);
  };

  const changeFilter = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  const activeCount = services.filter((item) => item.is_active).length;
  const averagePrice = services.length
    ? services.reduce((sum, item) => sum + Number(item.price || 0), 0) / services.length
    : 0;
  const hasFilters =
    type !== "ALL" ||
    bookingMode !== "ALL" ||
    activity !== "ALL" ||
    Boolean(searchInput.trim());

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role?.name !== "Admin") return <Navigate to="/unauthorized" replace />;

  return (
    <AdminLayout title="Danh mục cận lâm sàng">
      <div className="clinical-page">
        <section className="clinical-page-hero">
          <div>
            <span className="clinical-eyebrow"><Activity size={16} /> Cấu hình hệ thống</span>
            <h2>Dịch vụ cận lâm sàng</h2>
            <p>Quản lý loại dịch vụ, hình thức đặt, mức giá, thời lượng và trạng thái cung cấp.</p>
          </div>
          <button type="button" className="clinical-button clinical-button--primary" onClick={openCreate} disabled={loading || saving}>
            <Plus size={18} /> Thêm dịch vụ
          </button>
        </section>

        <div className="clinical-summary-grid clinical-summary-grid--admin">
          <article className="clinical-summary-card">
            <Activity size={21} /><div><strong>{pagination.total}</strong><span>Tổng dịch vụ</span></div>
          </article>
          <article className="clinical-summary-card clinical-summary-card--success">
            <ShieldCheck size={21} /><div><strong>{activeCount}</strong><span>Đang hoạt động (trang)</span></div>
          </article>
          <article className="clinical-summary-card clinical-summary-card--info">
            <CircleDollarSign size={21} /><div><strong>{formatClinicalPrice(averagePrice)}</strong><span>Giá trung bình (trang)</span></div>
          </article>
          <article className="clinical-summary-card clinical-summary-card--warning">
            <ClipboardList size={21} /><div><strong>{statistics.total_orders || 0}</strong><span>Tổng phiếu chỉ định</span></div>
          </article>
        </div>

        <section className="clinical-catalog">
          <div className="clinical-catalog-filters">
            <label className="clinical-search">
              <Search size={18} />
              <input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Tìm tên dịch vụ..."
                aria-label="Tìm tên dịch vụ"
              />
            </label>
            <select
              value={type}
              onChange={(event) => changeFilter(setType)(event.target.value)}
              aria-label="Lọc theo loại dịch vụ"
            >
              {CLINICAL_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
            <select
              value={bookingMode}
              onChange={(event) => changeFilter(setBookingMode)(event.target.value)}
              aria-label="Lọc theo hình thức đặt"
            >
              <option value="ALL">Tất cả hình thức đặt</option>
              {CLINICAL_BOOKING_MODES.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
            <select
              value={activity}
              onChange={(event) => changeFilter(setActivity)(event.target.value)}
              aria-label="Lọc theo trạng thái"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="ACTIVE">Đang hoạt động</option>
              <option value="INACTIVE">Tạm ngừng</option>
            </select>
            {hasFilters && (
              <button type="button" className="clinical-clear-filter" onClick={resetFilters}>
                <RotateCcw size={16} /> Đặt lại
              </button>
            )}
          </div>

          {loading ? (
            <div className="clinical-state"><span className="clinical-loading-spinner" /><p>Đang tải danh mục...</p></div>
          ) : error ? (
            <div className="clinical-state clinical-state--error"><Activity size={30} /><h3>Không tải được danh mục</h3><p>{error}</p><button type="button" className="clinical-button clinical-button--secondary" onClick={() => setReloadToken((token) => token + 1)}><RefreshCcw size={16} /> Thử lại</button></div>
          ) : services.length ? (
            <>
              <div className="clinical-catalog-table-wrap">
                <table className="clinical-catalog-table">
                  <caption className="sr-only">Danh sách dịch vụ cận lâm sàng</caption>
                  <thead><tr><th scope="col">Dịch vụ</th><th scope="col">Loại</th><th scope="col">Thời lượng</th><th scope="col">Đơn giá</th><th scope="col">Trạng thái</th><th scope="col" aria-label="Thao tác" /></tr></thead>
                  <tbody>
                    {services.map((service) => (
                      <tr key={service.id}>
                        <td>
                          <div className="clinical-service-cell">
                            {service.image ? (
                              <img src={resolveMediaUrl(service.image)} alt="" />
                            ) : (
                              <span className="clinical-service-cell__placeholder"><ClinicalTypeIcon type={service.service_type} size={19} /></span>
                            )}
                            <div><strong>{service.name}</strong><small>{service.description || "Chưa có mô tả"}</small></div>
                          </div>
                        </td>
                        <td>
                          <span className={`clinical-catalog-type clinical-catalog-type--${service.service_type.toLowerCase()}`}><ClinicalTypeIcon type={service.service_type} size={16} /> {CLINICAL_TYPE_LABEL[service.service_type]}</span>
                          <span className={`clinical-booking-mode clinical-booking-mode--${(service.booking_mode || "DOCTOR_ORDER").toLowerCase()}`}>{CLINICAL_BOOKING_MODE_LABEL[service.booking_mode || "DOCTOR_ORDER"]}</span>
                        </td>
                        <td>{service.estimated_duration_minutes || "—"} phút</td>
                        <td><strong>{formatClinicalPrice(service.price)}</strong></td>
                        <td><button type="button" disabled={saving} className={`clinical-activity-toggle${service.is_active ? " active" : ""}`} onClick={() => toggleActivity(service)}><span /> {service.is_active ? "Hoạt động" : "Tạm ngừng"}</button></td>
                        <td><button type="button" disabled={saving} className="clinical-icon-button" onClick={() => openEdit(service)} aria-label={`Sửa ${service.name}`}><Pencil size={17} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="clinical-pagination">
                <span>
                  Hiển thị{" "}
                  {(pagination.page - 1) * pagination.limit + 1}–
                  {Math.min(pagination.page * pagination.limit, pagination.total)} /{" "}
                  {pagination.total} dịch vụ
                </span>
                <div>
                  <button
                    type="button"
                    disabled={pagination.page <= 1 || loading}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    aria-label="Trang trước"
                  >
                    Trước
                  </button>
                  <span>{pagination.page} / {pagination.totalPages}</span>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages || loading}
                    onClick={() => setPage((current) => current + 1)}
                    aria-label="Trang sau"
                  >
                    Sau
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="clinical-state"><Search size={30} /><h3>Không tìm thấy dịch vụ</h3><p>Thử thay đổi từ khóa hoặc bộ lọc.</p></div>
          )}
        </section>
      </div>

      {showForm && (
        <ClinicalServiceFormModal
          service={editing}
          submitting={saving}
          onClose={() => { if (!saving) { setShowForm(false); setEditing(null); } }}
          onSubmit={saveService}
        />
      )}
    </AdminLayout>
  );
}

export default AdminClinicalServices;
