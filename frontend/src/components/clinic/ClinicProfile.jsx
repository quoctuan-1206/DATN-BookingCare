import {
  ArrowRight,
  Building2,
  ExternalLink,
  Mail,
  MapPin,
  MapPinned,
  Phone,
  Stethoscope,
  Users,
} from "lucide-react";

function ClinicProfile({ clinic, specialtyCount = 0 }) {
  const mapQuery = encodeURIComponent(
    [clinic.name, clinic.address].filter(Boolean).join(", "),
  );

  return (
    <section className="cd-hero" aria-labelledby="clinic-title">
      <div className="cd-hero__media">
        <img
          src={clinic.image || "/clinic-placeholder.svg"}
          alt={clinic.name}
          onError={(event) => {
            event.currentTarget.src = "/clinic-placeholder.svg";
          }}
        />
        <span className="cd-hero__badge">
          <Building2 size={14} aria-hidden="true" />
          Cơ sở khám
        </span>
      </div>

      <div className="cd-hero__content">
        <div className="cd-hero__heading">
          <h1 id="clinic-title">{clinic.name}</h1>
        </div>

        <p className="cd-hero__address">
          <MapPin size={17} aria-hidden="true" />
          <span>{clinic.address || "Đang cập nhật địa chỉ"}</span>
        </p>

        <div className="cd-hero__meta">
          {clinic.phone ? (
            <a href={`tel:${clinic.phone}`} className="cd-hero__meta-item">
              <Phone size={15} aria-hidden="true" />
              {clinic.phone}
            </a>
          ) : null}

          {clinic.email ? (
            <a href={`mailto:${clinic.email}`} className="cd-hero__meta-item">
              <Mail size={15} aria-hidden="true" />
              {clinic.email}
            </a>
          ) : null}

          <span className="cd-hero__meta-item">
            <Users size={15} aria-hidden="true" />
            {clinic.doctor_count || 0} bác sĩ
          </span>

          {specialtyCount > 0 ? (
            <span className="cd-hero__meta-item">
              <Stethoscope size={15} aria-hidden="true" />
              {specialtyCount} chuyên khoa
            </span>
          ) : null}
        </div>

        <div className="cd-hero__actions">
          <a className="cd-btn cd-btn--primary" href="#bac-si">
            Đặt lịch khám
            <ArrowRight size={16} aria-hidden="true" />
          </a>
          <a
            className="cd-btn cd-btn--outline"
            href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MapPinned size={17} aria-hidden="true" />
            Xem trên Google Maps
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}

export default ClinicProfile;
