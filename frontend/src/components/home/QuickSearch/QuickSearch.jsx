import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  MapPin,
  Search,
} from "lucide-react";
import { getMinBookingDateYMD, isBookableDate } from "../../../utils/booking";
import { buildDoctorSearchParams } from "../../../utils/home-search";
import "./QuickSearch.css";

function QuickSearch({ clinics = [], clinicsLoading = false }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [clinicId, setClinicId] = useState("");
  const [workDate, setWorkDate] = useState("");
  const [time, setTime] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (workDate && !isBookableDate(workDate)) {
      setError("Vui lòng chọn ngày khám từ hôm nay trở đi.");
      return;
    }

    const params = buildDoctorSearchParams({
      search,
      clinicId,
      workDate,
      time,
      minDate: getMinBookingDateYMD(),
    });
    const query = params.toString();
    navigate(query ? `/doctors?${query}` : "/doctors");
  }

  return (
    <section
      className="home-quick-search"
      aria-labelledby="home-quick-search-title"
    >
      <div className="home-content-container">
        <div className="home-quick-search__heading">
          <div>
            <h2 id="home-quick-search-title">Tìm kiếm siêu nhanh</h2>
          </div>
          <p>Tìm lịch khám phù hợp theo bác sĩ, cơ sở và thời gian.</p>
        </div>

        <form className="home-quick-search__form" onSubmit={handleSubmit}>
          <label className="home-quick-search__field home-quick-search__field--query">
            <span>Tên bác sĩ hoặc chuyên khoa</span>
            <span className="home-quick-search__input">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Ví dụ: tim mạch, bác sĩ An..."
              />
            </span>
          </label>

          <label className="home-quick-search__field">
            <span>Ngày khám</span>
            <span className="home-quick-search__input">
              <CalendarDays size={18} aria-hidden="true" />
              <input
                type="date"
                value={workDate}
                min={getMinBookingDateYMD()}
                onChange={(event) => setWorkDate(event.target.value)}
              />
            </span>
          </label>

          <label className="home-quick-search__field">
            <span>Giờ mong muốn (từ giờ trở đi)</span>
            <span className="home-quick-search__input">
              <Clock3 size={18} aria-hidden="true" />
              <input
                type="time"
                value={time}
                onChange={(event) => setTime(event.target.value)}
              />
            </span>
          </label>

          <label className="home-quick-search__field">
            <span>Cơ sở y tế</span>
            <span className="home-quick-search__input">
              <MapPin size={18} aria-hidden="true" />
              <select
                value={clinicId}
                disabled={clinicsLoading}
                onChange={(event) => setClinicId(event.target.value)}
              >
                <option value="">
                  {clinicsLoading ? "Đang tải cơ sở..." : "Tất cả cơ sở"}
                </option>
                {clinics.map((clinic) => (
                  <option key={clinic.id} value={clinic.id}>
                    {clinic.name}
                  </option>
                ))}
              </select>
            </span>
          </label>

          <button className="home-quick-search__submit" type="submit">
            Tìm bác sĩ
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </form>
        {error ? (
          <p className="home-quick-search__error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}

export default QuickSearch;
