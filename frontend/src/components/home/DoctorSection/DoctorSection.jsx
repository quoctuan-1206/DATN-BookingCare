import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  CircleAlert,
  MapPin,
  RotateCcw,
  Star,
  UserRound,
} from "lucide-react";
import SectionHeader from "../../common/SectionHeader/SectionHeader";
import doctorService from "../../../services/doctor.service";
import { getHomeDoctorCardData } from "../../../utils/home-display";
import { getApiErrorMessage } from "../../../api/axios";
import ClinicMap from "../ClinicMap/ClinicMap";
import "./DoctorSection.css";

function DoctorSection({
  clinics = [],
  clinicsLoading = false,
  clinicsError = "",
}) {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const result = await doctorService.getDoctors({ page: 1, limit: 20 });
        if (!cancelled) setDoctors(result.data || []);
      } catch (loadError) {
        if (cancelled) return;
        setDoctors([]);
        setError(
          getApiErrorMessage(loadError, "Không tải được danh sách bác sĩ."),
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

  const featuredDoctors = doctors
    .map((doctor) => ({
      doctor,
      display: getHomeDoctorCardData(doctor),
    }))
    .filter(({ display }) => display.id != null && display.name)
    .sort((a, b) => {
      const ratingDifference =
        Number(b.display.rating || 0) - Number(a.display.rating || 0);
      if (ratingDifference) return ratingDifference;
      return (
        Number(b.display.reviewCount || 0) - Number(a.display.reviewCount || 0)
      );
    })
    .slice(0, 5);

  const defaultClinicId = featuredDoctors[0]?.doctor?.clinic_id;

  return (
    <section className="section home-modern-section home-doctor-section">
      <div className="home-content-container">
        <SectionHeader
          title="Bác sĩ nổi bật"
          description="Kết nối nhanh với bác sĩ phù hợp và đặt lịch khám chỉ trong vài bước."
          viewMoreLink="/doctors"
          viewMoreLabel="Xem tất cả"
        />

        <div className="home-care-board">
          <div className="home-care-doctors">
            {loading ? (
              <div
                className="home-care-skeleton"
                role="status"
                aria-label="Đang tải bác sĩ nổi bật"
              >
                {Array.from({ length: 4 }, (_, index) => (
                  <div className="home-care-skeleton__row" key={index} aria-hidden="true">
                    <span className="home-care-skeleton__avatar" />
                    <span className="home-care-skeleton__copy">
                      <span className="home-care-skeleton__line home-care-skeleton__line--name" />
                      <span className="home-care-skeleton__line home-care-skeleton__line--specialty" />
                      <span className="home-care-skeleton__line home-care-skeleton__line--meta" />
                    </span>
                    <span className="home-care-skeleton__action" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="home-care-state" role="alert">
                <span className="home-care-state__icon is-error">
                  <CircleAlert size={24} aria-hidden="true" />
                </span>
                <h3>Không tải được bác sĩ nổi bật</h3>
                <p>{error}</p>
                <button
                  type="button"
                  className="home-care-state__action"
                  onClick={() => setReload((value) => value + 1)}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  Thử lại
                </button>
              </div>
            ) : featuredDoctors.length === 0 ? (
              <div className="home-care-state" role="status">
                <span className="home-care-state__icon">
                  <UserRound size={24} aria-hidden="true" />
                </span>
                <h3>Chưa có bác sĩ nổi bật</h3>
                <p>Thông tin bác sĩ sẽ hiển thị khi được cập nhật.</p>
              </div>
            ) : (
              <div className="home-care-doctor-list">
                {featuredDoctors.map(({ doctor, display }) => (
                  <article className="home-care-doctor" key={doctor.id}>
                    <Link
                      className="home-care-doctor__avatar"
                      to={`/doctors/${doctor.id}`}
                      aria-label={`Xem hồ sơ ${display.name}`}
                    >
                      {display.image ? (
                        <img src={display.image} alt="" loading="lazy" />
                      ) : (
                        <UserRound size={26} aria-hidden="true" />
                      )}
                    </Link>

                    <div className="home-care-doctor__info">
                      <Link
                        className="home-care-doctor__name"
                        to={`/doctors/${doctor.id}`}
                      >
                        {display.name}
                      </Link>

                      {display.specialty ? (
                        <span className="home-care-doctor__specialty">
                          {display.specialty}
                        </span>
                      ) : null}

                      <div className="home-care-doctor__meta">
                        {display.clinic ? (
                          <span className="home-care-doctor__clinic">
                            <MapPin size={13} aria-hidden="true" />
                            {display.clinic}
                          </span>
                        ) : null}

                        {display.rating ? (
                          <span className="home-care-doctor__rating">
                            <Star
                              size={13}
                              aria-hidden="true"
                              fill="currentColor"
                            />
                            <strong>{display.rating.toFixed(1)}</strong>
                            <small>({display.reviewCount})</small>
                          </span>
                        ) : (
                          <span className="home-care-doctor__rating is-empty">
                            <Star size={13} aria-hidden="true" />
                            Chưa có đánh giá
                          </span>
                        )}
                      </div>
                    </div>

                    <Link
                      className="home-care-doctor__book"
                      to={`/doctors/${doctor.id}`}
                      aria-label={`Đặt lịch khám với ${display.name}`}
                    >
                      <CalendarDays size={14} aria-hidden="true" />
                      Đặt lịch
                    </Link>
                  </article>
                ))}
              </div>
            )}
          </div>

          <ClinicMap
            clinics={clinics}
            loading={clinicsLoading}
            error={clinicsError}
            defaultClinicId={defaultClinicId}
          />
        </div>
      </div>
    </section>
  );
}

export default DoctorSection;
