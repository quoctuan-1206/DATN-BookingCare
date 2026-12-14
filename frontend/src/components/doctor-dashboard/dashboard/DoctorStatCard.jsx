function DoctorStatCard({ title, value, icon, note, accent = false }) {
  return (
    <div
      className={
        accent ? "doctor-stat-card doctor-stat-card--accent" : "doctor-stat-card"
      }
    >
      <div className="doctor-stat-icon" aria-hidden="true">
        {icon}
      </div>

      <div className="doctor-stat-content">
        <p className="doctor-stat-title">{title}</p>
        <p className="doctor-stat-value">
          {typeof value === "number" ? value.toLocaleString("vi-VN") : value}
        </p>
        {note && <p className="doctor-stat-note">{note}</p>}
      </div>
    </div>
  );
}

export default DoctorStatCard;
