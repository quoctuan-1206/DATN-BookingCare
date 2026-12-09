import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import Header from "../../components/common/Header/Header";
import Footer from "../../components/common/Footer/Footer";
import ClinicFilter from "../../components/clinic/ClinicFilter";
import ClinicCard from "../../components/clinic/ClinicCard";
import clinicService from "../../services/clinic.service";
import doctorService from "../../services/doctor.service";
import { getApiErrorMessage } from "../../api/axios";
import "../../styles/clinic-listing.css";
import {
  CLINIC_SORT_OPTIONS,
  CLINIC_TYPES,
  buildClinicRatingMap,
  buildPageNumbers,
  filterClinics,
  getClinicRegion,
  sortClinics,
} from "../../utils/clinic-listing";

const PAGE_SIZE = 4;
const VIEW_STORAGE_KEY = "medite-clinics-view";

function readStoredView() {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === "list" ? "list" : "grid";
  } catch {
    return "grid";
  }
}

async function loadAllClinics() {
  const first = await clinicService.getClinics({ page: 1, limit: 100 });
  const clinics = [...(first.data || [])];
  const totalPages = Number(first.pagination?.total_pages) || 1;

  for (let page = 2; page <= totalPages; page += 1) {
    const result = await clinicService.getClinics({ page, limit: 100 });
    clinics.push(...(result.data || []));
  }
  return clinics;
}

async function loadAllDoctors() {
  const first = await doctorService.getDoctors({ page: 1, limit: 100 });
  const doctors = [...(first.data || [])];
  const totalPages = Number(first.pagination?.total_pages) || 1;

  for (let page = 2; page <= totalPages; page += 1) {
    const result = await doctorService.getDoctors({ page, limit: 100 });
    doctors.push(...(result.data || []));
  }
  return doctors;
}

function Clinics() {
  const [allClinics, setAllClinics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [region, setRegion] = useState("");
  const [type, setType] = useState("");
  const [minRating, setMinRating] = useState("");
  const [sort, setSort] = useState("default");
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState(readStoredView);

  const searchInputRef = useRef(null);
  const resultsRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    async function loadClinics() {
      setLoading(true);
      setLoadError(false);

      try {
        const [clinicResult, doctorResult] = await Promise.allSettled([
          loadAllClinics(),
          loadAllDoctors(),
        ]);

        if (cancelled) return;

        if (clinicResult.status !== "fulfilled") {
          throw clinicResult.reason;
        }

        const ratingMap =
          doctorResult.status === "fulfilled"
            ? buildClinicRatingMap(doctorResult.value || [])
            : new Map();

        const clinics = (clinicResult.value || []).map((clinic) => {
          const stats = ratingMap.get(Number(clinic.id));
          return {
            ...clinic,
            rating: stats?.rating ?? 0,
            review_count: stats?.review_count ?? 0,
          };
        });

        setAllClinics(clinics);
      } catch (error) {
        if (cancelled) return;
        setAllClinics([]);
        setLoadError(true);
        toast.error(
          getApiErrorMessage(error, "Không tải được danh sách cơ sở y tế"),
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadClinics();
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const regions = useMemo(() => {
    const values = new Set(
      allClinics.map((clinic) => getClinicRegion(clinic.address)).filter(Boolean),
    );
    return [...values].sort((a, b) => a.localeCompare(b, "vi"));
  }, [allClinics]);

  const filteredClinics = useMemo(
    () =>
      sortClinics(
        filterClinics(allClinics, { search, region, type, minRating }),
        sort,
      ),
    [allClinics, minRating, region, search, sort, type],
  );

  const pageCount = Math.max(1, Math.ceil(filteredClinics.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleClinics = useMemo(
    () =>
      filteredClinics.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE,
      ),
    [currentPage, filteredClinics],
  );

  const pageNumbers = useMemo(
    () => buildPageNumbers(currentPage, pageCount),
    [currentPage, pageCount],
  );

  const hasActiveFilters = Boolean(
    searchInput.trim() || search || region || type || minRating || sort !== "default",
  );

  const activeChips = useMemo(() => {
    const chips = [];

    if (search) {
      chips.push({
        key: "search",
        label: `Từ khóa: “${search}”`,
        onRemove: () => {
          setSearchInput("");
          setSearch("");
          setPage(1);
        },
      });
    }

    if (region) {
      chips.push({
        key: "region",
        label: region,
        onRemove: () => {
          setRegion("");
          setPage(1);
        },
      });
    }

    if (type) {
      chips.push({
        key: "type",
        label: CLINIC_TYPES[type] || type,
        onRemove: () => {
          setType("");
          setPage(1);
        },
      });
    }

    if (minRating) {
      chips.push({
        key: "rating",
        label: `Đánh giá từ ${minRating} sao`,
        onRemove: () => {
          setMinRating("");
          setPage(1);
        },
      });
    }

    if (sort !== "default") {
      chips.push({
        key: "sort",
        label: `Sắp xếp: ${
          CLINIC_SORT_OPTIONS.find((option) => option.value === sort)?.label ||
          sort
        }`,
        onRemove: () => {
          setSort("default");
          setPage(1);
        },
      });
    }

    return chips;
  }, [minRating, region, search, sort, type]);

  function scrollToResults() {
    const reduceMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    resultsRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  }

  function goToPage(nextPage) {
    const safePage = Math.min(Math.max(1, nextPage), pageCount);
    if (safePage === currentPage) return;
    setPage(safePage);
    requestAnimationFrame(scrollToResults);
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
    searchInputRef.current?.focus();
  }

  function clearAllFilters() {
    setSearchInput("");
    setSearch("");
    setRegion("");
    setType("");
    setMinRating("");
    setSort("default");
    setPage(1);
    searchInputRef.current?.focus();
  }

  function changeView(nextView) {
    setViewMode(nextView);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, nextView);
    } catch {
      // View preference is optional; ignore storage failures.
    }
  }

  const gridClassName = `cl-grid${viewMode === "list" ? " is-list" : ""}`;

  return (
    <>
      <Header />

      <main id="main-content" className="cl-page">
        <div className="cl-container">
          <nav className="cl-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Trang chủ</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">Cơ sở y tế</span>
          </nav>

          <header className="cl-page-head">
            <h1>Cơ sở y tế</h1>
            <p>Tìm kiếm và khám phá các cơ sở y tế uy tín trên toàn quốc</p>
          </header>

          <ClinicFilter
            search={searchInput}
            onSearchChange={setSearchInput}
            onClearSearch={clearSearch}
            onSubmit={submitSearch}
            inputRef={searchInputRef}
            regions={regions}
            region={region}
            type={type}
            minRating={minRating}
            sort={sort}
            onRegionChange={(value) => {
              setRegion(value);
              setPage(1);
            }}
            onTypeChange={(value) => {
              setType(value);
              setPage(1);
            }}
            onRatingChange={(value) => {
              setMinRating(value);
              setPage(1);
            }}
            onSortChange={(value) => {
              setSort(value);
              setPage(1);
            }}
            onClearAll={clearAllFilters}
            hasActiveFilters={hasActiveFilters}
          />

          {activeChips.length > 0 && (
            <div
              className="cl-active-filters"
              aria-label="Bộ lọc đang áp dụng"
            >
              <span className="cl-active-filters__label">Đang áp dụng:</span>
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  className="cl-chip"
                  aria-label={`Bỏ bộ lọc ${chip.label}`}
                  onClick={chip.onRemove}
                >
                  <span>{chip.label}</span>
                  <X size={13} aria-hidden="true" />
                </button>
              ))}
            </div>
          )}

          {!loading && !loadError && (
            <div className="cl-results-bar" ref={resultsRef}>
              <p
                className="cl-result-count"
                role="status"
                aria-live="polite"
                aria-atomic="true"
              >
                Tìm thấy <strong>{filteredClinics.length}</strong> cơ sở y tế
              </p>

              <div
                className="cl-view-toggle"
                role="group"
                aria-label="Kiểu hiển thị"
              >
                <button
                  type="button"
                  className={viewMode === "grid" ? "is-active" : ""}
                  aria-pressed={viewMode === "grid"}
                  title="Dạng lưới"
                  onClick={() => changeView("grid")}
                >
                  <LayoutGrid size={18} aria-hidden="true" />
                  <span className="sr-only">Dạng lưới</span>
                </button>
                <button
                  type="button"
                  className={viewMode === "list" ? "is-active" : ""}
                  aria-pressed={viewMode === "list"}
                  title="Dạng danh sách"
                  onClick={() => changeView("list")}
                >
                  <List size={18} aria-hidden="true" />
                  <span className="sr-only">Dạng danh sách</span>
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <div
              className={`${gridClassName} cl-skeleton-grid`}
              role="status"
              aria-label="Đang tải cơ sở y tế"
            >
              {Array.from({ length: PAGE_SIZE }, (_, index) => (
                <div className="cl-skeleton-card" key={index} aria-hidden="true">
                  <span className="cl-skeleton-media" />
                  <span className="cl-skeleton-body">
                    <span className="cl-skeleton-line cl-skeleton-line--title" />
                    <span className="cl-skeleton-line" />
                    <span className="cl-skeleton-line cl-skeleton-line--short" />
                    <span className="cl-skeleton-line cl-skeleton-line--link" />
                  </span>
                </div>
              ))}
            </div>
          ) : loadError ? (
            <div className="cl-state" role="alert">
              <span className="cl-state__icon">
                <CircleAlert size={26} aria-hidden="true" />
              </span>
              <h2>Chưa tải được danh sách cơ sở y tế</h2>
              <p>Vui lòng kiểm tra kết nối rồi thử lại.</p>
              <button
                type="button"
                className="cl-btn cl-btn--primary"
                onClick={() => setReload((value) => value + 1)}
              >
                Thử lại
              </button>
            </div>
          ) : allClinics.length === 0 ? (
            <div className="cl-state" role="status">
              <span className="cl-state__icon">
                <Building2 size={26} aria-hidden="true" />
              </span>
              <h2>Chưa có cơ sở y tế nào</h2>
              <p>Danh sách cơ sở y tế sẽ hiển thị tại đây khi được cập nhật.</p>
              <button
                type="button"
                className="cl-btn cl-btn--primary"
                onClick={() => setReload((value) => value + 1)}
              >
                Tải lại
              </button>
            </div>
          ) : filteredClinics.length === 0 ? (
            <div className="cl-state" role="status">
              <span className="cl-state__icon">
                <Search size={26} aria-hidden="true" />
              </span>
              <h2>Không tìm thấy cơ sở y tế phù hợp</h2>
              <p>
                {minRating
                  ? "Chưa có cơ sở y tế nào đạt mức đánh giá đã chọn. Thử chọn mức thấp hơn hoặc xóa bộ lọc."
                  : "Thử đổi từ khóa, khu vực hoặc loại cơ sở để xem thêm kết quả."}
              </p>
              <button
                type="button"
                className="cl-btn cl-btn--primary"
                onClick={clearAllFilters}
              >
                <RotateCcw size={16} aria-hidden="true" />
                Xóa bộ lọc
              </button>
            </div>
          ) : (
            <>
              <div className={gridClassName}>
                {visibleClinics.map((clinic) => (
                  <ClinicCard key={clinic.id} clinic={clinic} />
                ))}
              </div>

              <nav
                className="cl-pagination"
                aria-label="Phân trang danh sách cơ sở y tế"
              >
                <button
                  type="button"
                  className="cl-page-btn cl-page-btn--nav"
                  onClick={() => goToPage(currentPage - 1)}
                  disabled={currentPage === 1}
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
                          className="cl-pagination__ellipsis"
                          aria-hidden="true"
                        >
                          …
                        </span>
                      )}
                      <button
                        type="button"
                        className={`cl-page-btn${
                          pageNumber === currentPage ? " is-active" : ""
                        }`}
                        aria-current={
                          pageNumber === currentPage ? "page" : undefined
                        }
                        aria-label={`Trang ${pageNumber}`}
                        onClick={() => goToPage(pageNumber)}
                      >
                        {pageNumber}
                      </button>
                    </Fragment>
                  );
                })}

                <button
                  type="button"
                  className="cl-page-btn cl-page-btn--nav"
                  onClick={() => goToPage(currentPage + 1)}
                  disabled={currentPage === pageCount}
                  aria-label="Trang sau"
                >
                  <ChevronRight size={17} aria-hidden="true" />
                </button>
              </nav>
            </>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}

export default Clinics;
