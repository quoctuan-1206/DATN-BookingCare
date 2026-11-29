import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import Header from "../../components/common/Header/Header";
import Footer from "../../components/common/Footer/Footer";
import DoctorProfile from "../../components/doctor/DoctorProfile";
import DoctorBiography from "../../components/doctor/DoctorBiography";
import BookingGuide from "../../components/doctor/BookingGuide";
import DoctorReview from "../../components/doctor/DoctorReview";
import BookingPanel from "../../components/doctor/BookingPanel";
import doctorService from "../../services/doctor.service";
import scheduleService from "../../services/schedule.service";
import { getApiErrorMessage } from "../../api/axios";
import { getMinBookingDateYMD } from "../../utils/booking";
import {
  getBookableWorkplaces,
  getScheduleDateOptions,
  getSchedulesForWorkplace,
  getWorkplaceSelection,
} from "../../utils/doctor-detail";

function DoctorDetail() {
  const { id } = useParams();
  const [doctor, setDoctor] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [doctorError, setDoctorError] = useState("");
  const [doctorRetry, setDoctorRetry] = useState(0);
  const [selectedWorkplaceId, setSelectedWorkplaceId] = useState(null);
  const [dateOptions, setDateOptions] = useState([]);
  const [schedulesByDate, setSchedulesByDate] = useState({});
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSchedule, setSelectedSchedule] = useState(null);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleError, setScheduleError] = useState("");
  const [scheduleRetry, setScheduleRetry] = useState(0);

  const workplaces = useMemo(
    () => getBookableWorkplaces(doctor?.workplaces),
    [doctor?.workplaces],
  );
  const selectedWorkplace = workplaces.find(
    (workplace) => Number(workplace.id) === Number(selectedWorkplaceId),
  );

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setDoctorError("");
      setDoctor(null);
      setSelectedWorkplaceId(null);
      setDateOptions([]);
      setSchedulesByDate({});
      setSelectedDate("");
      setSelectedSchedule(null);
      setScheduleLoading(false);
      setScheduleError("");
      setActiveTab("overview");
      try {
        const doctorData = await doctorService.getDoctorById(id);

        if (cancelled) return;

        setDoctor(doctorData);
        const firstWorkplace = getBookableWorkplaces(
          doctorData?.workplaces,
        )[0];
        setScheduleLoading(Boolean(firstWorkplace));
        setSelectedWorkplaceId(firstWorkplace?.id ?? null);
      } catch (error) {
        if (!cancelled) {
          setDoctorError(
            getApiErrorMessage(error, "Không tải được thông tin bác sĩ"),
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
  }, [doctorRetry, id]);

  useEffect(() => {
    if (!doctor || !selectedWorkplaceId) return undefined;

    let cancelled = false;

    async function loadSchedules() {
      try {
        const scheduleMap = await scheduleService.getDoctorScheduleMap(
          doctor.id,
          {
            doctor_workplace_id: selectedWorkplaceId,
            from_date: getMinBookingDateYMD(),
            limit: 200,
          },
        );
        if (cancelled) return;

        const workplaceSchedules = getSchedulesForWorkplace(
          scheduleMap.schedules,
          selectedWorkplaceId,
        );
        const nextDateOptions = getScheduleDateOptions(
          workplaceSchedules,
          getMinBookingDateYMD(),
        );
        const nextSchedulesByDate = workplaceSchedules.reduce((byDate, slot) => {
          if (!byDate[slot.work_date]) byDate[slot.work_date] = [];
          byDate[slot.work_date].push(slot);
          return byDate;
        }, {});

        setDateOptions(nextDateOptions);
        setSchedulesByDate(nextSchedulesByDate);
        setSelectedDate(nextDateOptions[0]?.value || "");
      } catch (error) {
        if (!cancelled) {
          setScheduleError(
            getApiErrorMessage(error, "Không tải được lịch khám"),
          );
        }
      } finally {
        if (!cancelled) setScheduleLoading(false);
      }
    }

    loadSchedules();
    return () => {
      cancelled = true;
    };
  }, [doctor, scheduleRetry, selectedWorkplaceId]);

  const slots = useMemo(() => {
    if (!selectedDate) return [];
    return [...(schedulesByDate[selectedDate] || [])].sort((a, b) =>
      String(a.start_time || "").localeCompare(String(b.start_time || "")),
    );
  }, [schedulesByDate, selectedDate]);

  const handleSelectSlot = (slot) => {
    if (!slot?.available) return;
    setSelectedSchedule(slot);
  };

  const handleDateChange = (date) => {
    if (!dateOptions.some((option) => option.value === date)) return;
    setSelectedDate(date);
    setSelectedSchedule(null);
  };

  const handleWorkplaceChange = (workplaceId) => {
    const nextId = Number(workplaceId) || null;
    const selection = getWorkplaceSelection(nextId);
    setSelectedWorkplaceId(selection.selectedWorkplaceId);
    setSelectedDate(selection.selectedDate);
    setSelectedSchedule(selection.selectedSchedule);
    setDateOptions(selection.dateOptions);
    setSchedulesByDate(selection.schedulesByDate);
    setScheduleError("");
    setScheduleLoading(Boolean(nextId));
  };

  if (loading) {
    return (
      <>
        <Header />
        <section className="doctor-detail-page">
          <div className="container doctor-detail">
            <p>Đang tải thông tin bác sĩ...</p>
          </div>
        </section>
        <Footer />
      </>
    );
  }

  if (!doctor) {
    return (
      <>
        <Header />
        <section className="doctor-detail-page">
          <div className="container doctor-detail">
            <div className="doctor-detail-load-error" role="alert">
              <h1>
                {doctorError
                  ? "Không tải được hồ sơ bác sĩ"
                  : "Không tìm thấy bác sĩ"}
              </h1>
              {doctorError ? <p>{doctorError}</p> : null}
              {doctorError ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setDoctorRetry((attempt) => attempt + 1)}
                >
                  Thử tải lại
                </button>
              ) : null}
            </div>
            <Link to="/doctors" className="doctor-detail-back">
              ←
              Quay lại danh sách
            </Link>
          </div>
        </section>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />
      <section className="doctor-detail-page">
        <div className="container doctor-detail">
          <Link to="/doctors" className="doctor-detail-back">
            <ArrowLeft size={17} aria-hidden="true" />
            Quay lại danh sách bác sĩ
          </Link>

          <div className="doctor-detail-columns">
            <div className="doctor-detail-main">
              <DoctorProfile doctor={doctor} />
              <div
                className="doctor-section-nav"
                role="tablist"
                aria-label="Thông tin bác sĩ"
              >
                <button
                  id="doctor-tab-overview"
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "overview"}
                  aria-controls="doctor-panel-overview"
                  tabIndex={activeTab === "overview" ? 0 : -1}
                  className={activeTab === "overview" ? "active" : ""}
                  onClick={() => setActiveTab("overview")}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                      event.preventDefault();
                      setActiveTab("reviews");
                      document.getElementById("doctor-tab-reviews")?.focus();
                    }
                  }}
                >
                  Tổng quan
                </button>
                <button
                  id="doctor-tab-reviews"
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "reviews"}
                  aria-controls="doctor-panel-reviews"
                  tabIndex={activeTab === "reviews" ? 0 : -1}
                  className={activeTab === "reviews" ? "active" : ""}
                  onClick={() => setActiveTab("reviews")}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                      event.preventDefault();
                      setActiveTab("overview");
                      document.getElementById("doctor-tab-overview")?.focus();
                    }
                  }}
                >
                  Đánh giá
                </button>
              </div>

              <section
                id="doctor-panel-overview"
                className="doctor-tab-panel"
                role="tabpanel"
                aria-labelledby="doctor-tab-overview"
                tabIndex={0}
                hidden={activeTab !== "overview"}
              >
                <DoctorBiography doctor={doctor} />
              </section>
              <section
                id="doctor-panel-reviews"
                className="doctor-tab-panel"
                role="tabpanel"
                aria-labelledby="doctor-tab-reviews"
                tabIndex={0}
                hidden={activeTab !== "reviews"}
              >
                <DoctorReview doctorId={doctor.id} />
              </section>
              <BookingGuide />
            </div>
            <BookingPanel
              doctor={doctor}
              workplaces={workplaces}
              selectedWorkplaceId={selectedWorkplaceId}
              onWorkplaceChange={handleWorkplaceChange}
              dateOptions={dateOptions}
              selectedDate={selectedDate}
              onDateChange={handleDateChange}
              slots={slots}
              selectedSchedule={selectedSchedule}
              onSelectSlot={handleSelectSlot}
              scheduleLoading={scheduleLoading}
              scheduleError={scheduleError}
              onRetry={() => {
                setScheduleLoading(true);
                setScheduleError("");
                setDateOptions([]);
                setSchedulesByDate({});
                setSelectedDate("");
                setSelectedSchedule(null);
                setScheduleRetry((attempt) => attempt + 1);
              }}
              hasWorkplace={Boolean(selectedWorkplace)}
            />
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}

export default DoctorDetail;
