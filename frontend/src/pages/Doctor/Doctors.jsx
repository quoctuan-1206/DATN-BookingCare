import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { CalendarDays, ChevronDown, CircleAlert, Stethoscope } from "lucide-react";
import Header from "../../components/common/Header/Header";
import Footer from "../../components/common/Footer/Footer";
import {
  DirectoryPage,
  DirectorySearch,
  DirectorySkeletonGrid,
  DirectoryState,
} from "../../components/common/directory/Directory";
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
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [searchInput, setSearchInput] = useState(initialSearch.search);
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
      setLoadError(false);
      try {
        const [doctorsResult, specialtiesResult] = await Promise.all([
          doctorService.getDoctors({ page: 1, limit: 100 }),
          specialtyService.getSpecialties({ page: 1, limit: 100 }),
        ]);
        if (cancelled) return;
        setAllDoctors(doctorsResult.data || []);
        setSpecialties(specialtiesResult.data || []);
      } catch (error) {
        if (cancelled) return;
        setAllDoctors([]);
        setSpecialties([]);
        setLoadError(true);
        toast.error(
          getApiErrorMessage(error, "Không tải được danh sách bác sĩ"),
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
        (doctor) =>
          doctor.name?.toLowerCase().includes(kw) ||
          doctor.specialty?.toLowerCase().includes(kw) ||
          doctor.clinic?.toLowerCase().includes(kw),
      );
    }

    if (specialtyId) {
      list = list.filter((doctor) => doctor.specialty_id === Number(specialtyId));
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
    setSpecialtyId("");
    setClinicId("");
    setWorkDate("");
    setTime("");
    setSearchParams({});
  }

  const hasFilters = Boolean(
    search.trim() || specialtyId || clinicId || workDate || time,
  );
  const scheduleFilterLoading =
    hasScheduleFilters && scheduleResult.key !== scheduleFilterKey;
  const showResults = !loading && !loadError && !scheduleFilterLoading;

  return (
    <>
      <Header />

      <DirectoryPage
        breadcrumb="Bác sĩ"
        title="Bác sĩ"
        description="Tìm bác sĩ theo chuyên khoa, cơ sở y tế và lịch khám phù hợp."
      >
        <DirectorySearch
          value={searchInput}
          onChange={setSearchInput}
          onSubmit={submitSearch}
          onClear={clearSearch}
          placeholder="Tìm theo tên bác sĩ, chuyên khoa..."
          label="Tìm bác sĩ"
        />

        {showResults ? (
          <div className="dir-results">
            <p
              className="dir-result-count"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              Tìm thấy <strong>{filtered.length}</strong> bác sĩ
            </p>

            {specialties.length > 0 ? (
              <div className="dir-filter">
                <Stethoscope
                  size={16}
                  className="dir-filter__icon"
                  aria-hidden="true"
                />
                <label className="sr-only" htmlFor="doctor-specialty-filter">
                  Lọc theo chuyên khoa
                </label>
                <select
                  id="doctor-specialty-filter"
                  value={specialtyId}
                  onChange={(event) => setSpecialtyId(event.target.value)}
                >
                  <option value="">Tất cả chuyên khoa</option>
                  {specialties.map((item) => (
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
            title="Không tải được danh sách bác sĩ"
            description="Vui lòng kiểm tra kết nối rồi thử lại."
            actionLabel="Thử lại"
            onAction={() => setReload((value) => value + 1)}
          />
        ) : scheduleFilterLoading ? (
          <DirectoryState
            icon={CalendarDays}
            title="Đang tìm lịch khám phù hợp"
            description="Vui lòng chờ trong giây lát."
          />
        ) : hasScheduleFilters && scheduleResult.error ? (
          <DirectoryState
            icon={CircleAlert}
            tone="error"
            role="alert"
            title="Không tải được lịch khám phù hợp"
            description={scheduleResult.error}
            actionLabel="Thử tải lại"
            onAction={() => setScheduleRetry((attempt) => attempt + 1)}
          />
        ) : filtered.length === 0 ? (
          <DirectoryState
            icon={Stethoscope}
            title="Không tìm thấy bác sĩ phù hợp"
            description={
              hasScheduleFilters
                ? "Không có bác sĩ có lịch trống phù hợp với thời gian đã chọn."
                : hasFilters
                  ? "Thử đổi từ khóa hoặc xóa bộ lọc để xem lại danh sách."
                  : "Hiện chưa có bác sĩ để hiển thị."
            }
            actionLabel={hasFilters ? "Xóa bộ lọc" : undefined}
            onAction={hasFilters ? clearFilters : undefined}
          />
        ) : (
          <div className="dir-grid">
            {filtered.map((doctor) => (
              <DoctorCard key={doctor.id} doctor={doctor} />
            ))}
          </div>
        )}
      </DirectoryPage>

      <Footer />
    </>
  );
}

export default Doctors;
