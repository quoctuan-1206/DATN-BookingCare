function FormSection({
  title,
  description,
  columns = 2,
  className = "",
  children,
}) {
  return (
    <section className={`af-section ${className}`.trim()}>
      {(title || description) && (
        <div className="af-section-head">
          {title && <h3>{title}</h3>}
          {description && <p>{description}</p>}
        </div>
      )}
      <div className={`af-grid af-grid--${columns}`}>{children}</div>
    </section>
  );
}

export default FormSection;
