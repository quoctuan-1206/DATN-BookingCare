import KpiCard from "../../ui/KpiCard";

function StatCard({ label, value, icon, caption, loading, emphasis = false }) {
  return (
    <KpiCard
      label={label}
      value={value}
      icon={icon}
      note={caption}
      loading={loading}
      emphasis={emphasis}
    />
  );
}

export default StatCard;
