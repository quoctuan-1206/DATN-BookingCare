import { Fragment, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  HeartPulse,
  LayoutGrid,
  Microscope,
  RotateCcw,
  ScanLine,
  ScanSearch,
  Search,
  Star,
  Waves,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { Link, useSearchParams } from "react-router-dom";
import Header from "../../components/common/Header/Header";
import Footer from "../../components/common/Footer/Footer";
import {
  CLINICAL_TYPES,
  CLINICAL_TYPE_LABEL,
} from "../../components/clinical/clinical.constants";
import { getApiErrorMessage } from "../../api/axios";
import clinicalService from "../../services/clinical.service";
import { resolveMediaUrl } from "../../utils/media";
import {
  buildCatalogQuery,
  normalizeCatalogPagination,
} from "../../utils/clinical-catalog";
import "../../styles/clinical-listing.css";

const PAGE_SIZE = 9;

const SERVICE_TYPE_ICONS = {
  ALL: LayoutGrid,
  LAB: Microscope,
  XRAY: ScanLine,
  ULTRASOUND: Waves,
  ENDOSCOPY: ScanSearch,
  ECG: HeartPulse,
};

function ServiceTypeIcon({ type, size = 17 }) {
  const Icon = SERVICE_TYPE_ICONS[type] || Activity;
  return <Icon size={size} aria-hidden="true" />;
}

function formatPrice(value) {
  if (value === null || value === undefined || value === "") return "Liên hệ";
  const price = Number(value);
  if (!Number.isFinite(price) || price <= 0) return "Liên hệ";
  return `${price.toLocaleString("vi-VN")} đ`;
}

function getServiceRating(service) {
  const rating = Number(
    service?.rating ?? service?.average_rating ?? service?.avg_rating,
  );
  const count = Number(
    service?.review_count ?? service?.total_reviews ?? service?.rating_count,
  );

  if (!Number.isFinite(rating) || rating <= 0) return null;

  return {
    value: rating,
    count: Number.isFinite(count) && count > 0 ? count : 0,
  };
}

function buildPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set([
    1,
    totalPages,
    currentPage,
    currentPage - 1,
    currentPage + 1,
  ]);

  return [...pages]
    .filter((page) => page >= 1 && page <= totalPages)
    .sort((a, b) => a - b);
}

function ServiceImage({ service, typeLabel }) {
  const [imageFailed, setImageFailed] = useState(!service.image);
  const imageUrl = service.image ? resolveMediaUrl(service.image) : "";

  if (!imageUrl || imageFailed) {
    return (
      <div className="cs-card__placeholder" aria-hidden="true">
        <span className="cs-card__placeholder-icon">
          <ServiceTypeIcon type={service.service_type} size={32} />
        </span>
        <span className="cs-card__placeholder-label">{typeLabel}</span>
        <span className="cs-card__placeholder-brand">MediUTE</span>
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt=""
      loading="lazy"
      onError={() => setImageFailed(true)}
    />
  );
}

function ClinicalServiceCard({ service }) {
  const typeLabel =
    CLINICAL_TYPE_LABEL[service.service_type] ||
    service.service_type_label ||
    service.service_type ||
    "Cận lâm sàng";
  const rating = getServiceRating(service);
  const duration = Number(service.estimated_duration_minutes);
  const hasDuration = Number.isFinite(duration) && duration > 0;

  return (
    <Link className="cs-card" to={`/clinical-services/${service.id}`}>
      <div className="cs-card__media">
        <ServiceImage service={service} typeLabel={typeLabel} />
        <span className="cs-card__badge">
          <ServiceTypeIcon type={service.service_type} size={13} />
          {typeLabel}
        </span>
      </div>

      <div className="cs-card__body">
        <h2 className="cs-card__title">{service.name}</h2>

        <div className="cs-card__meta">
          {rating && (
            <span className="cs-card__rating">
              <Star size={14} aria-hidden="true" fill="currentColor" />
              <strong>{rating.value.toFixed(1)}</strong>
              {rating.count > 0 && <span>({rating.count} đánh giá)</span>}
            </span>
          )}
          {hasDuration && (
            <span>
              <Clock size={14} aria-hidden="true" />
              {duration} phút
            </span>
          )}
        </div>

        <div className="cs-card__price">
          <span>Giá dịch vụ</span>
          <strong>{formatPrice(service.price)}</strong>
        </div>

        <span className="cs-card__cta">
          Xem chi tiết
          <ArrowRight size={15} aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

function ClinicalServiceCatalog() {
  const [searchParams, setSearchParams] = useSearchParams();
  const serviceType = searchParams.get("service_type") || "";
  const [services, setServices] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: PAGE_SIZE,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("default");
  const [page, setPage] = useState(1);

  const activeServiceType = CLINICAL_TYPES.some(
    (type) => type.value === serviceType,
  )
    ? serviceType
    : "";

  useEffect(() => {
    let cancelled = false;

    async function loadServices() {
      setLoading(true);
      setError("");
      // Không giữ dữ liệu của filter/page cũ.
      setServices([]);

      const query = buildCatalogQuery({
        page,
        limit: PAGE_SIZE,
        serviceType: activeServiceType,
        bookingMode: "SELF_BOOKING",
        search,
        sort: sortBy,
      });

      try {
        const response = await clinicalService.getPublicServices(query);
        if (cancelled) return;
        setServices(response.data || []);
        setPagination(
          normalizeCatalogPagination(response.pagination, {
            page: query.page,
            limit: query.limit,
          }),
        );
      } catch (loadError) {
        if (cancelled) return;
        const message = getApiErrorMessage(
          loadError,
          "Không tải được danh sách dịch vụ cận lâm sàng",
        );
        setError(message);
        toast.error(message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadServices();
    return () => {
      cancelled = true;
    };
  }, [activeServiceType, page, reload, search, sortBy]);

  const pageCount = pagination.totalPages;
  const pageNumbers = useMemo(
    () => buildPageNumbers(pagination.page, pageCount),
    [pageCount, pagination.page],
  );
  const selectedType = activeServiceType || "ALL";

  function selectType(value) {
    setPage(1);
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value === "ALL") next.delete("service_type");
        else next.set("service_type", value);
        return next;
      },
      { replace: true },
    );
  }

  function submitSearch(event) {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  function clearSearch() {
    setSearchInput("");
    setSearch("");
    setPage(1);
  }

  function clearFilters() {
    setSearchInput("");
    setSearch("");
    setSortBy("default");
    setPage(1);
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete("service_type");
        return next;
      },
      { replace: true },
    );
  }

  return (
    <>
      <Header />

      <main id="main-content" className="cs-page">
        <div className="cs-container">
          <nav className="cs-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Trang chủ</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">Cận lâm sàng</span>
          </nav>

          <header className="cs-page-head">
            <h1>Cận lâm sàng</h1>
            <p>
              Đặt lịch nhanh chóng các dịch vụ xét nghiệm và chẩn đoán hình ảnh.
            </p>
          </header>

          <div className="cs-categories" role="group" aria-label="Danh mục dịch vụ">
            {CLINICAL_TYPES.map((type) => {
              const isActive = selectedType === type.value;
              return (
                <button
                  key={type.value}
                  type="button"
                  className={`cs-category${isActive ? " is-active" : ""}`}
                  aria-pressed={isActive}
                  onClick={() => selectType(type.value)}
                >
                  <ServiceTypeIcon type={type.value} size={17} />
                  <span>{type.label}</span>
                </button>
              );
            })}
          </div>

          <form className="cs-search" role="search" onSubmit={submitSearch}>
            <Search size={20} aria-hidden="true" />
            <label className="sr-only" htmlFor="clinical-service-search">
              Tìm theo tên dịch vụ
            </label>
            <input
              id="clinical-service-search"
              className="cs-search__input"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Tìm theo tên dịch vụ..."
            />
            {searchInput ? (
              <button
                className="cs-search__clear"
                type="button"
                aria-label="Xóa từ khóa"
                onClick={clearSearch}
              >
                <X size={16} aria-hidden="true" />
              </button>
            ) : null}
            <button className="cs-search__submit" type="submit">
              <Search size={17} aria-hidden="true" />
              <span>Tìm kiếm</span>
            </button>
          </form>

          {!loading && !error ? (
            <div className="cs-results">
              <p
                className="cs-result-count"
                role="status"
                aria-live="polite"
                aria-atomic="true"
              >
                Tìm thấy <strong>{pagination.total}</strong> dịch vụ
              </p>

              <div className="cs-sort">
                <ArrowUpDown
                  size={16}
                  className="cs-sort__icon"
                  aria-hidden="true"
                />
                <label htmlFor="clinical-service-sort">Sắp xếp:</label>
                <select
                  id="clinical-service-sort"
                  value={sortBy}
                  onChange={(event) => {
                    setSortBy(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="default">Mặc định</option>
                  <option value="price-asc">Giá thấp đến cao</option>
                  <option value="price-desc">Giá cao đến thấp</option>
                  <option value="name">Tên A-Z</option>
                </select>
                <ChevronDown
                  size={15}
                  className="cs-sort__chevron"
                  aria-hidden="true"
                />
              </div>
            </div>
          ) : null}

          <section className="cs-content">
            {loading ? (
              <div
                className="cs-grid cs-skeleton-grid"
                role="status"
                aria-label="Đang tải dịch vụ"
              >
                {Array.from({ length: 6 }, (_, index) => (
                  <div
                    className="cs-skeleton-card"
                    key={index}
                    aria-hidden="true"
                  >
                    <span className="cs-skeleton-media" />
                    <span className="cs-skeleton-body">
                      <span className="cs-skeleton-line cs-skeleton-line--title" />
                      <span className="cs-skeleton-line cs-skeleton-line--short" />
                      <span className="cs-skeleton-line cs-skeleton-line--price" />
                      <span className="cs-skeleton-line cs-skeleton-line--cta" />
                    </span>
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="cs-state" role="alert">
                <span className="cs-state__icon">
                  <AlertCircle size={26} aria-hidden="true" />
                </span>
                <h2>Không tải được dịch vụ</h2>
                <p>{error}</p>
                <button
                  type="button"
                  className="cs-btn cs-btn--primary"
                  onClick={() => setReload((value) => value + 1)}
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  Thử lại
                </button>
              </div>
            ) : services.length === 0 ? (
              <div className="cs-state" role="status">
                <span className="cs-state__icon">
                  <Search size={26} aria-hidden="true" />
                </span>
                <h2>Không tìm thấy dịch vụ phù hợp</h2>
                <p>
                  {search
                    ? "Thử đổi từ khóa, chọn danh mục khác hoặc xóa bộ lọc để xem thêm dịch vụ."
                    : "Danh mục này chưa có dịch vụ tự đặt lịch. Hãy chọn danh mục khác để xem các dịch vụ khác."}
                </p>
                <button
                  type="button"
                  className="cs-btn cs-btn--primary"
                  onClick={clearFilters}
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  Xóa bộ lọc
                </button>
              </div>
            ) : (
              <div className="cs-grid">
                {services.map((service) => (
                  <ClinicalServiceCard key={service.id} service={service} />
                ))}
              </div>
            )}
          </section>

          {!loading && !error && pageCount > 1 ? (
            <nav className="cs-pagination" aria-label="Phân trang dịch vụ">
              <button
                type="button"
                className="cs-page-btn cs-page-btn--nav"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={pagination.page === 1}
                aria-label="Trang trước"
              >
                <ChevronLeft size={17} aria-hidden="true" />
              </button>

              {pageNumbers.map((pageNumber, index) => {
                const previous = pageNumbers[index - 1];
                return (
                  <Fragment key={pageNumber}>
                    {previous && pageNumber - previous > 1 && (
                      <span
                        className="cs-pagination__ellipsis"
                        aria-hidden="true"
                      >
                        …
                      </span>
                    )}
                    <button
                      type="button"
                      className={`cs-page-btn${
                        pageNumber === pagination.page ? " is-active" : ""
                      }`}
                      aria-current={
                        pageNumber === pagination.page ? "page" : undefined
                      }
                      aria-label={`Trang ${pageNumber}`}
                      onClick={() => setPage(pageNumber)}
                    >
                      {pageNumber}
                    </button>
                  </Fragment>
                );
              })}

              <button
                type="button"
                className="cs-page-btn cs-page-btn--nav"
                onClick={() =>
                  setPage((current) => Math.min(pageCount, current + 1))
                }
                disabled={pagination.page === pageCount}
                aria-label="Trang sau"
              >
                <ChevronRight size={17} aria-hidden="true" />
              </button>
            </nav>
          ) : null}
        </div>
      </main>

      <Footer />
    </>
  );
}

export default ClinicalServiceCatalog;
