function StatCard({ label, value, icon, tone = "blue", caption, loading }) {
    const displayValue =
        value === null || value === undefined
            ? "—"
            : Number(value).toLocaleString("vi-VN");

    return (
        <article
            className={`mda-stat mda-tone-${tone}`}
            aria-busy={loading || undefined}
        >
            <span className="mda-stat-icon" aria-hidden="true">
                {icon}
            </span>

            <div className="mda-stat-body">
                <p className="mda-stat-label">{label}</p>

                {loading ? (
                    <>
                        <span
                            className="mda-skeleton mda-skeleton-value"
                            aria-hidden="true"
                        />
                        <span className="sr-only">Đang tải</span>
                    </>
                ) : (
                    <p className="mda-stat-value">{displayValue}</p>
                )}

                {caption && <p className="mda-stat-caption">{caption}</p>}
            </div>
        </article>
    );
}

export default StatCard;
