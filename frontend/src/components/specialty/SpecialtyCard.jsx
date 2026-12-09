import { Link } from "react-router-dom";
import { ArrowRight, Hospital, Stethoscope } from "lucide-react";
import { DirectoryCardImage } from "../common/directory/Directory";

function SpecialtyCard({ specialty }) {
  const desc = specialty.description || "";
  const shortDesc = desc.length > 80 ? `${desc.slice(0, 80).trim()}...` : desc;

  return (
    <Link to={`/specialties/${specialty.id}`} className="specialty-card">
      <DirectoryCardImage
        src={specialty.image}
        alt=""
        icon={Stethoscope}
      />

      <div className="specialty-card-body">
        <h2 className="specialty-card-title">{specialty.name}</h2>

        {shortDesc && <p className="specialty-card-desc">{shortDesc}</p>}

        <div className="specialty-card-stats">
          <span className="specialty-card-stat">
            <Stethoscope size={14} aria-hidden="true" />
            {specialty.doctor_count || 0} bác sĩ
          </span>
          <span className="specialty-card-stat">
            <Hospital size={14} aria-hidden="true" />
            {specialty.clinic_count || 0} cơ sở y tế
          </span>
        </div>

        <span className="specialty-card-link">
          Xem chuyên khoa
          <ArrowRight size={14} aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

export default SpecialtyCard;
