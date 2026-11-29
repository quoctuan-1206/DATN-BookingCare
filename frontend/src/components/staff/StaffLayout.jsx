import { Navigate } from "react-router-dom";
import { PackageOpen } from "lucide-react";
import PortalLayout from "../layout/PortalLayout";
import { STAFF_NAV_GROUPS } from "../layout/staff-nav";
import EmptyState from "../ui/EmptyState";
import { useAuth } from "../../context/auth-context";

function StaffLayout({ children, title }) {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (!["STAFF", "Admin"].includes(user.role?.name || user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  const isAdmin = (user.role?.name || user.role) === "Admin";
  const isUnassignedStaff = !isAdmin && !user?.clinic_id;
  const clinicName = user?.clinics?.name || "Chưa phân công cơ sở";

  return (
    <PortalLayout
      roleName="StaffWorkspace"
      roleLabel={isAdmin ? "Quản trị viên" : "Nhân viên cận lâm sàng"}
      sectionLabel="Nhân viên"
      title={title}
      subtitle={isAdmin ? "Đang xem workspace nhân viên" : clinicName}
      navGroups={STAFF_NAV_GROUPS}
      searchPlaceholder="Tìm trang nhân viên..."
      accountMeta={isAdmin ? "Quản trị viên" : clinicName}
    >
      {isUnassignedStaff ? (
        <EmptyState
          icon={PackageOpen}
          title="Chưa được phân công cơ sở làm việc"
          description="Vui lòng liên hệ quản trị viên để được gán cơ sở trước khi sử dụng workspace nhân viên."
        />
      ) : (
        children
      )}
    </PortalLayout>
  );
}

export default StaffLayout;
