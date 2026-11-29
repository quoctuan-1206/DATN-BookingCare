import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Home, Search, X, ChevronDown } from "lucide-react";
import Header from "../../components/common/Header/Header";
import Footer from "../../components/common/Footer/Footer";
import DoctorCard from "../../components/doctor/DoctorCard";
import doctorService from "../../services/doctor.service";
import specialtyService from "../../services/specialty.service";
import scheduleService from "../../services/schedule.service";
import { getApiErrorMessage } from "../../api/axios";
import { getMinBookingDateYMD, isBookableDate } from "../../utils/booking";
import {
  filterDoctorsBySchedule,
  readDoctorSearchParams,
} from "../../utils/home-search";

function Doctors() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [initialSearch] = useState(() => readDoctorSearchParams(searchParams));
  const [allDoctors, setAllDoctors] = useState([]);
  const [specialties, setSpecialties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(initialSearch.search);
  const [specialtyId, setSpecialtyId] = useState(initialSearch.specialtyId);
  const [clinicId, setClinicId] = useState(initialSearch.clinicId);
  const [workDate, setWorkDate] = useState(initialSearch.workDate);
  const [time, setTime] = useState(initialSearch.time);
  const [scheduleRetry, setScheduleRetry] = useState(0);
  const [scheduleResult, setScheduleResult] = useState({
    key: "",
    schedules: [],
    error: "",
  });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const [doctorsResult, specialtiesResult] = await Promise.all([
          doctorService.getDoctors({ page: 1, limit: 100 }),
          specialtyService.getSpecialties({ page: 1, limit: 100 }),
        ]);
        if (!cancelled) {
          setAllDoctors(doctorsResult.data || []);
          setSpecialties(specialtiesResult.data || []);
        }
      } catch (error) {
        if (!cancelled) {
          setAllDoctors([]);
          setSpecialties([]);
          toast.error(
            getApiErrorMessage(error, "Không tải được danh sách bác sĩ"),
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const hasScheduleFilters = Boolean(clinicId || workDate || time);
  const scheduleFilterKey = `${clinicId}|${workDate}|${time}|${scheduleRetry}`;

  useEffect(() => {
    if (!hasScheduleFilters) return undefined;

    let cancelled = false;

    async function loadSchedules() {
      if (workDate && !isBookableDate(workDate)) {
        setScheduleResult({
          key: scheduleFilterKey,
          schedules: [],
          error: "Vui lòng chọn ngày khám từ hôm nay trở đi.",
        });
        return;
      }

      const params = {
        available_only: true,
        limit: 200,
        from_date: getMinBookingDateYMD(),
      };
      if (clinicId) params.clinic_id = Number(clinicId);
      if (workDate) {
        delete params.from_date;
        params.work_date = workDate;
      }

      try {
        const result = await scheduleService.getSchedules(params);
        if (!cancelled) {
          setScheduleResult({
            key: scheduleFilterKey,
            schedules: result.data || [],
            error: "",
          });
        }
      } catch (error) {
        if (!cancelled) {
          setScheduleResult({
            key: scheduleFilterKey,
            schedules: [],
            error: getApiErrorMessage(error, "Không tải được lịch khám phù hợp"),
          });
        }
      }
    }

    loadSchedules();
    return () => {
      cancelled = true;
    };
  }, [clinicId, hasScheduleFilters, scheduleFilterKey, workDate]);

  const filtered = useMemo(() => {
    let list = allDoctors;

    if (search.trim()) {
      const kw = search.trim().toLowerCase();
      list = list.filter(
        (d) =>
          d.name?.toLowerCase().includes(kw) ||
          d.specialty?.toLowerCase().includes(kw) ||
          d.clinic?.toLowerCase().includes(kw),
      );
    }

    if (specialtyId) {
      list = list.filter((d) => d.specialty_id === Number(specialtyId));
    }

    if (hasScheduleFilters) {
      if (scheduleResult.key !== scheduleFilterKey || scheduleResult.error) {
        return [];
      }
      list = filterDoctorsBySchedule(
        list,
        scheduleResult.schedules,
        time,
      );
    }

    return list;
  }, [
    allDoctors,
    hasScheduleFilters,
    scheduleFilterKey,
    scheduleResult,
    search,
    specialtyId,
    time,
  ]);

  const clearFilters = () => {
    setSearch("");
    setSpecialtyId("");
    setClinicId("");
    setWorkDate("");
    setTime("");
    setSearchParams({});
  };

  const hasFilters =
    search.trim() || specialtyId || clinicId || workDate || time;
  const scheduleFilterLoading =
    hasScheduleFilters && scheduleResult.key !== scheduleFilterKey;

  return (
    <>
      <Header />
      <div className="specialty-list-page">
        <div className="specialty-list-inner">
          <nav className="specialty-breadcrumb specialty-breadcrumb--list">
            <Link to="/">
              <Home size={16} />
            </Link>
            <span>/ Bác sĩ</span>
          </nav>

          <div className="specialty-toolbar">
            <div className="specialty-search-box">
              <Search size={18} className="specialty-search-icon" />
              <input
                type="text"
                className="specialty-search-input"
                placeholder="Tìm bác sĩ..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className="specialty-search-clear"
                  onClick={() => setSearch("")}
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {!loading && specialties.length > 0 && (
              <div className="specialty-dropdown-wrap">
                <ChevronDown size={16} className="specialty-dropdown-icon" />
                <select
                  className="specialty-dropdown"
                  value={specialtyId}
                  onChange={(e) => setSpecialtyId(e.target.value)}
                >
                  <option value="">Tất cả chuyên khoa</option>
                  {specialties.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {hasFilters && (
            <div className="specialty-filter-info">
              <span>
                Tìm thấy <strong>{filtered.length}</strong> bác sĩ
              </span>
              <button
                type="button"
                className="specialty-clear-btn"
                onClick={clearFilters}
              >
                Xóa bộ lọc
              </button>
            </div>
          )}

          {loading ? (
            <p>Đang tải danh sách bác sĩ...</p>
          ) : scheduleFilterLoading ? (
            <p role="status">Đang tìm lịch khám phù hợp...</p>
          ) : hasScheduleFilters && scheduleResult.error ? (
            <div className="specialty-empty" role="alert">
              <p>{scheduleResult.error}</p>
              <button
                type="button"
                className="specialty-clear-btn"
                onClick={() => setScheduleRetry((attempt) => attempt + 1)}
              >
                Thử tải lại
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <p className="specialty-empty">
              {hasScheduleFilters
                ? "Không tìm thấy bác sĩ có lịch trống phù hợp với thời gian đã chọn."
                : "Không tìm thấy bác sĩ phù hợp."}
            </p>
          ) : (
            <div className="specialty-grid">
              {filtered.map((doctor) => (
                <DoctorCard key={doctor.id} doctor={doctor} />
              ))}
            </div>
          )}
        </div>
      </div>
      <Footer />
    </>
  );
}

export default Doctors;
