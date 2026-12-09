import { useEffect, useMemo, useState } from "react";
import { ChevronDown, CircleAlert, Stethoscope } from "lucide-react";
import toast from "react-hot-toast";
import Header from "../../components/common/Header/Header";
import Footer from "../../components/common/Footer/Footer";
import {
  DirectoryPage,
  DirectorySearch,
  DirectorySkeletonGrid,
  DirectoryState,
} from "../../components/common/directory/Directory";
import SpecialtyCard from "../../components/specialty/SpecialtyCard";
import specialtyService from "../../services/specialty.service";
import { getApiErrorMessage } from "../../api/axios";

function Specialties() {
  const [allSpecialties, setAllSpecialties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [activeId, setActiveId] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError(false);
      try {
        const result = await specialtyService.getSpecialties({
          page: 1,
          limit: 100,
        });
        if (!cancelled) setAllSpecialties(result.data || []);
      } catch (error) {
        if (cancelled) return;
        setAllSpecialties([]);
        setLoadError(true);
        toast.error(
          getApiErrorMessage(error, "Không tải được danh sách chuyên khoa"),
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const filtered = useMemo(() => {
    let list = allSpecialties;

    if (search.trim()) {
      const kw = search.trim().toLowerCase();
      list = list.filter((item) => item.name.toLowerCase().includes(kw));
    }

    if (activeId) {
      list = list.filter((item) => item.id === Number(activeId));
    }

    return list;
  }, [activeId, allSpecialties, search]);

  function submitSearch(event) {
    event.preventDefault();
    setSearch(searchInput.trim());
  }

  function clearSearch() {
    setSearchInput("");
    setSearch("");
  }

  function clearFilters() {
    setSearchInput("");
    setSearch("");
    setActiveId("");
  }

  const hasFilters = Boolean(search.trim() || activeId);

  return (
    <>
      <Header />

      <DirectoryPage
        breadcrumb="Chuyên khoa"
        title="Chuyên khoa"
        description="Khám phá các chuyên khoa và tìm bác sĩ phù hợp với nhu cầu của bạn."
      >
        <DirectorySearch
          value={searchInput}
          onChange={setSearchInput}
          onSubmit={submitSearch}
          onClear={clearSearch}
          placeholder="Tìm theo tên chuyên khoa..."
          label="Tìm chuyên khoa"
        />

        {!loading && !loadError ? (
          <div className="dir-results">
            <p
              className="dir-result-count"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              Tìm thấy <strong>{filtered.length}</strong> chuyên khoa
            </p>

            {allSpecialties.length > 0 ? (
              <div className="dir-filter">
                <Stethoscope
                  size={16}
                  className="dir-filter__icon"
                  aria-hidden="true"
                />
                <label className="sr-only" htmlFor="specialty-filter">
                  Lọc theo chuyên khoa
                </label>
                <select
                  id="specialty-filter"
                  value={activeId}
                  onChange={(event) => setActiveId(event.target.value)}
                >
                  <option value="">Tất cả chuyên khoa</option>
                  {allSpecialties.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={15}
                  className="dir-filter__chevron"
                  aria-hidden="true"
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {loading ? (
          <DirectorySkeletonGrid />
        ) : loadError ? (
          <DirectoryState
            icon={CircleAlert}
            tone="error"
            role="alert"
            title="Không tải được danh sách chuyên khoa"
            description="Vui lòng kiểm tra kết nối rồi thử lại."
            actionLabel="Thử lại"
            onAction={() => setReload((value) => value + 1)}
          />
        ) : filtered.length === 0 ? (
          <DirectoryState
            icon={Stethoscope}
            title="Không tìm thấy chuyên khoa phù hợp"
            description={
              hasFilters
                ? "Thử đổi từ khóa hoặc xóa bộ lọc để xem lại danh sách."
                : "Hiện chưa có chuyên khoa để hiển thị."
            }
            actionLabel={hasFilters ? "Xóa bộ lọc" : undefined}
            onAction={hasFilters ? clearFilters : undefined}
          />
        ) : (
          <div className="dir-grid">
            {filtered.map((specialty) => (
              <SpecialtyCard key={specialty.id} specialty={specialty} />
            ))}
          </div>
        )}
      </DirectoryPage>

      <Footer />
    </>
  );
}

export default Specialties;
