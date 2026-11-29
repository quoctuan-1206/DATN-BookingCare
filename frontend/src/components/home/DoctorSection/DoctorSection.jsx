import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, MapPin, Star, UserRound } from "lucide-react";
import SectionHeader from "../../common/SectionHeader/SectionHeader";
import doctorService from "../../../services/doctor.service";
import { getHomeDoctorCardData } from "../../../utils/home-display";
import ClinicMap from "../ClinicMap/ClinicMap";

function RatingStars({ rating }) {
  const roundedRating = Math.round(Number(rating || 0));

  return (
    <span className="home-rating-stars" aria-label={`${rating || 0} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={14}
          fill={star <= roundedRating ? "currentColor" : "none"}
        />
      ))}
    </span>
  );
}

function DoctorSection({
  clinics = [],
  clinicsLoading = false,
  clinicsError = "",
}) {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const result = await doctorService.getDoctors({ page: 1, limit: 20 });
        if (!cancelled) setDoctors(result.data || []);
      } catch (loadError) {
        if (!cancelled) {
          setDoctors([]);
          setError(loadError?.message || "Không tải được danh sách bác sĩ.");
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

  const featuredDoctors = doctors
    .map((doctor) => ({
      doctor,
      display: getHomeDoctorCardData(doctor),
    }))
    .filter(({ display }) => display.id != null && display.name)
    .sort((a, b) => {
      const ratingDifference = Number(b.display.rating || 0) - Number(a.display.rating || 0);
      if (ratingDifference) return ratingDifference;
      return Number(b.display.reviewCount || 0) - Number(a.display.reviewCount || 0);
    })
    .slice(0, 3);

  return (
    <section className="section home-modern-section home-doctor-section">
      <div className="home-content-container">
        <SectionHeader
          title="Bác sĩ nổi bật"
          viewMoreLink="/doctors"
          viewMoreLabel="Xem tất cả"
        />

        <div className="home-doctor-map-layout">
          <div className="home-doctor-list">
            {loading ? (
              <p className="home-section-empty" role="status">
                Đang tải bác sĩ...
              </p>
            ) : error ? (
              <p className="home-section-empty" role="alert">{error}</p>
            ) : featuredDoctors.length === 0 ? (
              <p className="home-section-empty" role="status">
                Chưa có thông tin bác sĩ để hiển thị.
              </p>
            ) : (
              featuredDoctors.map(({ doctor, display }) => (
                <article key={doctor.id} className="home-doctor-row">
                  <Link
                    className="home-doctor-row__avatar"
                    to={`/doctors/${doctor.id}`}
                    aria-label={`Xem hồ sơ ${display.name}`}
                  >
                    {display.image ? (
                      <img
                        src={display.image}
                        alt=""
                        loading="lazy"
                        aria-hidden="true"
                      />
                    ) : (
                      <UserRound size={27} aria-hidden="true" />
                    )}
                  </Link>

                  <div className="home-doctor-row__info">
                    <Link
                      className="home-doctor-row__name"
                      to={`/doctors/${doctor.id}`}
                    >
                      {display.name}
                    </Link>
                    {display.specialty ? (
                      <span className="home-doctor-row__specialty">
                        {display.specialty}
                      </span>
                    ) : null}
                    <div className="home-doctor-row__meta">
                      {display.experienceYears ? (
                        <span>{display.experienceYears} năm kinh nghiệm</span>
                      ) : null}
                      {display.clinic ? (
                        <span className="home-doctor-row__clinic">
                          <MapPin size={13} aria-hidden="true" />
                          {display.clinic}
                        </span>
                      ) : null}
                      {display.rating ? (
                        <span className="home-doctor-row__rating">
                          <RatingStars rating={display.rating} />
                          <strong>{display.rating.toFixed(1)}</strong>
                          <small>({display.reviewCount})</small>
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <Link
                    className="home-doctor-row__book"
                    to={`/doctors/${doctor.id}`}
                    aria-label={`Xem lịch và đặt khám với ${display.name}`}
                  >
                    <CalendarDays size={15} aria-hidden="true" />
                    Đặt lịch
                  </Link>
                </article>
              ))
            )}
          </div>

          <ClinicMap
            clinics={clinics}
            loading={clinicsLoading}
            error={clinicsError}
          />
        </div>
      </div>
    </section>
  );
}

export default DoctorSection;
