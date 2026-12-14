import PanelState from "../../ui/PanelState";

function DoctorPanelState({ loading = false, icon, title, description }) {
  return (
    <PanelState
      variant={loading ? "loading" : "empty"}
      icon={icon}
      title={title}
      description={description}
    />
  );
}

export default DoctorPanelState;
