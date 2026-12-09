import { Info } from "lucide-react";

function ClinicSection({
  id,
  eyebrow,
  title,
  icon: Icon = Info,
  action,
  className = "",
  children,
}) {
  return (
    <section id={id} className={`cd-section ${className}`.trim()}>
      <header className="cd-section__head">
        <span className="cd-section__icon">
          <Icon size={20} aria-hidden="true" />
        </span>
        <div className="cd-section__heading">
          <span className="cd-section__eyebrow">{eyebrow}</span>
          <h2>{title}</h2>
        </div>
        {action ? <div className="cd-section__action">{action}</div> : null}
      </header>

      <div className="cd-section__body">{children}</div>
    </section>
  );
}

export default ClinicSection;
