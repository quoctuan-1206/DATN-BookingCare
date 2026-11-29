const TONE_BY_COLOR = {
  "#0d9488": "teal",
  "#2563eb": "blue",
  "#f59e0b": "amber",
  "#ef4444": "rose",
};

function DoctorStatCard({ title, value, icon, color = "#0d9488", note }) {
  const tone = TONE_BY_COLOR[color] || "teal";

  return (
    <div className="doctor-stat-card">
      <div className={`doctor-stat-icon doctor-stat-icon--${tone}`}>
        {icon}
      </div>

      <div className="doctor-stat-content">
        <h2 className="doctor-stat-title">{title}</h2>
        <p className="doctor-stat-value">
          {typeof value === "number" ? value.toLocaleString("vi-VN") : value}
        </p>
        {note && <p className="doctor-stat-note">{note}</p>}
      </div>
    </div>
  );
}

export default DoctorStatCard;
