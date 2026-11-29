import { Navigate, useLocation } from "react-router-dom";
import PortalLayout from "../../layout/PortalLayout";
import { ADMIN_NAV_GROUPS } from "./admin-nav";
import { useAuth } from "../../../context/auth-context";

function AdminLayout({ children, title, subtitle }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return null;
  if (!user) {
    return (
      <Navigate to="/login" replace state={{ from: location.pathname }} />
    );
  }
  if ((user.role?.name || user.role) !== "Admin") {
    return <Navigate to="/unauthorized" replace />;
  }

  return (
    <PortalLayout
      roleName="Admin"
      roleLabel="Quản trị viên"
      sectionLabel="Quản trị"
      title={title}
      subtitle={subtitle}
      navGroups={ADMIN_NAV_GROUPS}
      notificationTo="/admin/notifications"
      profileTo="/admin/profile"
      settingsTo="/admin/settings"
      searchPlaceholder="Tìm trang quản trị..."
      accountMeta="Quản trị hệ thống"
    >
      {children}
    </PortalLayout>
  );
}

export default AdminLayout;
