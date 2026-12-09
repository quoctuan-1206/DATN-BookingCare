import { Link } from "react-router-dom";
import { ArrowRight, MapPin, Phone, Star, Users } from "lucide-react";

function ClinicCard({ clinic }) {
  const reviewCount = Number(clinic.review_count) || 0;
  const rating = Number(clinic.rating) || 0;
  const hasRating = reviewCount > 0 && rating > 0;

  function handleImageLoad(event) {
    const image = event.currentTarget;
    const ratio = image.naturalWidth / image.naturalHeight;
    const name = String(clinic.image || "").split("?")[0].split("/").pop();
    const filenameSuggestsLogo = /(?:^|[-_.])(logo|brand|emblem)(?:[-_.]|$)/i.test(
      name || "",
    );

    image.dataset.fit = filenameSuggestsLogo || ratio <= 1.2 ? "contain" : "cover";
  }

  function handleImageError(event) {
    event.currentTarget.dataset.fit = "contain";
    event.currentTarget.src = "/clinic-placeholder.svg";
  }

  return (
    <Link to={`/clinics/${clinic.id}`} className="cl-card">
      <div className="cl-card__media">
        <img
          src={clinic.image || "/clinic-placeholder.svg"}
          alt=""
          loading="lazy"
          onLoad={handleImageLoad}
          onError={handleImageError}
        />
      </div>

      <div className="cl-card__body">
        <h2 className="cl-card__title">{clinic.name}</h2>

        <p className="cl-card__address">
          <MapPin size={15} aria-hidden="true" />
          <span>{clinic.address || "Đang cập nhật địa chỉ"}</span>
        </p>

        <div className="cl-card__meta">
          <span>
            <Users size={15} aria-hidden="true" />
            {Number(clinic.doctor_count) || 0} bác sĩ
          </span>
          {clinic.phone && (
            <span>
              <Phone size={15} aria-hidden="true" />
              {clinic.phone}
            </span>
          )}
        </div>

        <p
          className={`cl-card__rating${hasRating ? "" : " is-empty"}`}
          aria-label={
            hasRating
              ? `Đánh giá ${rating.toFixed(1)} trên 5, ${reviewCount} lượt đánh giá`
              : "Chưa có đánh giá"
          }
        >
          <Star
            size={15}
            aria-hidden="true"
            fill={hasRating ? "currentColor" : "none"}
          />
          {hasRating ? (
            <>
              <strong>{rating.toFixed(1)}</strong>
              <span>({reviewCount} đánh giá)</span>
            </>
          ) : (
            <span>Chưa có đánh giá</span>
          )}
        </p>

        <span className="cl-card__cta">
          Xem chi tiết
          <ArrowRight size={15} aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

export default ClinicCard;
