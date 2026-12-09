import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import "./SectionHeader.css";

function SectionHeader({
  title,
  description,
  eyebrow,
  viewMoreLink,
  viewMoreLabel = "Xem thêm",
  className = "",
}) {
  return (
    <div
      className={`section-header${
        description || eyebrow ? " section-header--stacked" : ""
      }${className ? ` ${className}` : ""}`}
    >
      <div className="section-header__content">
        {eyebrow ? (
          <span className="section-header__eyebrow">{eyebrow}</span>
        ) : null}
        <h2>{title}</h2>
        {description ? (
          <p className="section-header__description">{description}</p>
        ) : null}
      </div>

      {viewMoreLink ? (
        <Link to={viewMoreLink} className="section-header__link">
          {viewMoreLabel}
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}

export default SectionHeader;
