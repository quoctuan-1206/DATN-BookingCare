import { Navigate } from "react-router-dom";
import PortalLayout from "../../layout/PortalLayout";
import { DOCTOR_NAV_GROUPS } from "../../layout/doctor-nav";
import { useAuth } from "../../../context/auth-context";

function DoctorLayout({ children, title }) {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;

  const specialty =
    user?.doctor_profile?.specialty?.name ||
    user?.doctor_profile?.specialty ||
    user?.specialty ||
    "Bác sĩ chuyên khoa";

  return (
    <PortalLayout
      roleName="Doctor"
      roleLabel="Bác sĩ"
      sectionLabel="Bác sĩ"
      title={title}
      subtitle={specialty}
      navGroups={DOCTOR_NAV_GROUPS}
      notificationTo="/doctor/notifications"
      profileTo="/doctor/profile"
      searchPlaceholder="Tìm trang bác sĩ..."
      accountMeta={specialty}
    >
      {children}
    </PortalLayout>
  );
}

export default DoctorLayout;
