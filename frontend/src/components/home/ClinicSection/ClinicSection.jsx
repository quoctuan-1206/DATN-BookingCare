import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Clock3, Heart, MapPin, Star } from "lucide-react";
import SectionHeader from "../../common/SectionHeader/SectionHeader";

function formatReviewCount(value) {
  const count = Number(value || 0);
  if (count < 1000) return count.toLocaleString("vi-VN");

  const compact = (count / 1000).toFixed(count >= 10000 ? 0 : 1);
  return `${compact.replace(".0", "")}k`;
}

function getFacilityCategory(clinic) {
  if (clinic.category) return clinic.category;
  if (clinic.type) return clinic.type;

  const name = String(clinic.name || "").toLocaleLowerCase("vi-VN");
  const knownCategories = [
    ["tai mũi họng", "Tai Mũi Họng"],
    ["da liễu", "Da liễu"],
    ["nha khoa", "Nha khoa"],
    ["mắt", "Nhãn khoa"],
    ["sản", "Sản phụ khoa"],
    ["nhi", "Nhi khoa"],
    ["tim mạch", "Tim mạch"],
  ];

  return knownCategories.find(([keyword]) => name.includes(keyword))?.[1] || "";
}

function ClinicSection({ clinics = [], loading = false, error = "" }) {
  const [favoriteIds, setFavoriteIds] = useState(() => new Set());

  function toggleFavorite(clinicId) {
    setFavoriteIds((current) => {
      const next = new Set(current);
      if (next.has(clinicId)) next.delete(clinicId);
      else next.add(clinicId);
      return next;
    });
  }

  return (
    <section className="section home-modern-section home-clinic-section">
      <div className="home-content-container">
        <SectionHeader
          title="Cơ sở y tế"
          viewMoreLink="/clinics"
          viewMoreLabel="Xem tất cả"
        />

        {loading ? (
          <p className="home-section-empty" role="status">
            Đang tải cơ sở y tế...
          </p>
        ) : error ? (
          <p className="home-section-empty" role="alert">{error}</p>
        ) : clinics.length === 0 ? (
          <p className="home-section-empty" role="status">
            Chưa có cơ sở y tế để hiển thị.
          </p>
        ) : (
          <div className="home-clinic-grid">
            {clinics.slice(0, 3).map((clinic) => {
              const rating = Number(clinic.rating);
              const reviewCount = formatReviewCount(clinic.review_count);
              const category = getFacilityCategory(clinic);
              const isFavorite = favoriteIds.has(clinic.id);
              const hasRating =
                Number.isFinite(rating) &&
                rating > 0 &&
                Number(clinic.review_count) > 0;

              return (
                <article key={clinic.id} className="home-clinic-card">
                  <div className="home-clinic-media">
                    <Link
                      className="home-clinic-photo"
                      to={`/clinics/${clinic.id}`}
                      aria-label={`Xem chi tiết ${clinic.name}`}
                    >
                      <img src={clinic.image} alt={clinic.name} loading="lazy" />
                    </Link>

                    {category ? (
                      <span className="home-clinic-badge">{category}</span>
                    ) : null}
                    <button
                      type="button"
                      className={`home-clinic-favorite${isFavorite ? " active" : ""}`}
                      onClick={() => toggleFavorite(clinic.id)}
                      aria-label={isFavorite ? `Bỏ yêu thích ${clinic.name}` : `Yêu thích ${clinic.name}`}
                      aria-pressed={isFavorite}
                    >
                      <Heart size={18} fill={isFavorite ? "currentColor" : "none"} />
                    </button>
                  </div>

                  <div className="home-clinic-body">
                    <Link className="home-clinic-title" to={`/clinics/${clinic.id}`}>
                      {clinic.name}
                    </Link>

                    {hasRating ? (
                      <div
                        className="home-clinic-rating"
                        aria-label={`${rating.toFixed(1)} sao, ${reviewCount} đánh giá`}
                      >
                        <Star size={16} fill="currentColor" aria-hidden="true" />
                        <strong>{rating.toFixed(1)}</strong>
                        <span>({reviewCount} đánh giá)</span>
                      </div>
                    ) : null}

                    <div className="home-clinic-services" aria-label="Dịch vụ nổi bật">
                      {category ? <span>{category}</span> : null}
                      {Number.isFinite(Number(clinic.doctor_count)) ? (
                        <span>{Number(clinic.doctor_count)} bác sĩ</span>
                      ) : null}
                    </div>

                    <div className="home-clinic-meta">
                      {clinic.address ? (
                        <p className="home-clinic-address">
                          <MapPin size={17} aria-hidden="true" />
                          <span>{clinic.address}</span>
                        </p>
                      ) : null}
                      {clinic.working_hours ? (
                        <p className="home-clinic-hours">
                          <Clock3 size={17} aria-hidden="true" />
                          <span>{clinic.working_hours}</span>
                        </p>
                      ) : null}
                    </div>

                    <div className="home-clinic-actions">
                      <Link className="home-clinic-detail" to={`/clinics/${clinic.id}`}>
                        Xem chi tiết <ChevronRight size={15} />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default ClinicSection;
