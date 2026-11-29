import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

function FormPage({
  eyebrow = "Quản trị",
  title,
  description,
  backTo,
  backLabel = "Quay lại danh sách",
  children,
}) {
  return (
    <div className="af-page">
      <div className="af-page-head">
        <div className="af-page-heading">
          {eyebrow && <span className="af-eyebrow">{eyebrow}</span>}
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>

        {backTo && (
          <Link to={backTo} className="af-back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            {backLabel}
          </Link>
        )}
      </div>

      <div className="af-card">{children}</div>
    </div>
  );
}

export default FormPage;
