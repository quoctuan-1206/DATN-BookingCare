import { Link } from "react-router-dom";
import { Building2, Heart, Star, UserRound } from "lucide-react";

function hasValue(value) {
  return value != null && String(value).trim() !== "" && value !== "—";
}

function DoctorProfile({ doctor }) {
  const displayName =
    [doctor.last_name, doctor.first_name].filter(Boolean).join(" ") ||
    doctor.name;
  const image = doctor.avatar || doctor.image;
  const hasAvatar = Boolean(
    image && !/^https?:\/\/picsum\.photos\//i.test(image),
  );
  const hasRating =
    Number(doctor.review_count) > 0 && Number(doctor.rating) > 0;

  return (
    <section className="doctor-profile">
      {hasAvatar ? (
        <img
          src={image}
          alt={displayName}
          className="doctor-profile__image"
        />
      ) : (
        <div className="doctor-profile__image doctor-profile__image--fallback" aria-hidden="true">
          <UserRound size={42} strokeWidth={1.5} />
        </div>
      )}

      <div className="doctor-profile__info">
        <h1>{displayName}</h1>
        {hasValue(doctor.degree) || hasValue(doctor.position) ? (
          <p className="doctor-profile__title">
            {[doctor.degree, doctor.position].filter(hasValue).join(" · ")}
          </p>
        ) : null}

        <ul className="doctor-profile__meta">
          {hasValue(doctor.specialty) ? (
            <li>
              <Heart size={16} aria-hidden="true" />
              {doctor.specialty_id ? (
                <Link
                  to={`/specialties/${doctor.specialty_id}`}
                  className="doctor-profile__specialty"
                >
                  {doctor.specialty}
                </Link>
              ) : (
                <span className="doctor-profile__specialty">{doctor.specialty}</span>
              )}
            </li>
          ) : null}
          {hasValue(doctor.clinic) ? (
            <li>
              <Building2 size={16} aria-hidden="true" />
              {doctor.clinic_id ? (
                <Link to={`/clinics/${doctor.clinic_id}`}>{doctor.clinic}</Link>
              ) : (
                <span>{doctor.clinic}</span>
              )}
            </li>
          ) : null}
        </ul>

        {hasRating ? (
          <div
            className="doctor-profile__rating"
            aria-label={`Đánh giá ${Number(doctor.rating).toFixed(1)} trên 5 từ ${doctor.review_count} lượt`}
          >
            <Star size={16} fill="currentColor" aria-hidden="true" />
            <strong>{Number(doctor.rating).toFixed(1)}</strong>
            <span>({doctor.review_count} đánh giá)</span>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default DoctorProfile;
