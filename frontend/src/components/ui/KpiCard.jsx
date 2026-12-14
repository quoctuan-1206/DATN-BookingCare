function KpiCard({
  label,
  value,
  icon,
  note,
  loading = false,
  emphasis = false,
  className = "",
}) {
  const displayValue =
    loading || value === null || value === undefined
      ? "—"
      : typeof value === "number"
        ? value.toLocaleString("vi-VN")
        : value;

  return (
    <article
      className={`portal-kpi${emphasis ? " portal-kpi--emphasis" : ""} ${className}`.trim()}
      aria-busy={loading || undefined}
    >
      {icon && (
        <span className="portal-kpi-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <div className="portal-kpi-body">
        <p className="portal-kpi-label">{label}</p>
        {loading ? (
          <>
            <span className="portal-kpi-skeleton" aria-hidden="true" />
            <span className="sr-only">Đang tải</span>
          </>
        ) : (
          <p className="portal-kpi-value">{displayValue}</p>
        )}
        {note && <p className="portal-kpi-note">{note}</p>}
      </div>
    </article>
  );
}

export default KpiCard;
