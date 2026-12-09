import { Link } from "react-router-dom";
import { ArrowRight, Building2, Star, UserRound } from "lucide-react";
import { DirectoryCardImage } from "../common/directory/Directory";

function DoctorCard({ doctor }) {
  const rating = Number(doctor.rating) || 0;
  const reviewCount = Number(doctor.review_count) || 0;
  const hasRating = rating > 0 && reviewCount > 0;

  return (
    <Link to={`/doctors/${doctor.id}`} className="specialty-card doctor-list-card">
      <DirectoryCardImage src={doctor.image} alt="" icon={UserRound} />

      <div className="specialty-card-body">
        <h2 className="specialty-card-title">{doctor.name}</h2>

        {doctor.specialty ? (
          <p className="specialty-card-desc">{doctor.specialty}</p>
        ) : null}

        <div className="specialty-card-stats">
          <span className="specialty-card-stat">
            <Building2 size={14} aria-hidden="true" />
            {doctor.clinic || "—"}
          </span>
          <span
            className={`specialty-card-stat specialty-card-rating${
              hasRating ? "" : " is-empty"
            }`}
          >
            <Star
              size={14}
              aria-hidden="true"
              fill={hasRating ? "currentColor" : "none"}
            />
            {hasRating ? (
              <>
                {rating.toFixed(1)}
                <span>({reviewCount} đánh giá)</span>
              </>
            ) : (
              "Chưa có đánh giá"
            )}
          </span>
        </div>

        <span className="specialty-card-link">
          Xem hồ sơ
          <ArrowRight size={14} aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

export default DoctorCard;
