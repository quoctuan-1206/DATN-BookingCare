import { Link } from "react-router-dom";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import FormPage from "../../components/admin/forms/FormPage";
import FormSection from "../../components/admin/forms/FormSection";
import FormField from "../../components/admin/forms/FormField";
import { useAuth } from "../../context/auth-context";
import { resolveMediaUrl } from "../../utils/media";

const ROLE_LABELS = {
  Admin: "Quản trị viên",
  STAFF: "Nhân viên cận lâm sàng",
  Doctor: "Bác sĩ",
  Patient: "Bệnh nhân",
};

function Profile() {
  const { user } = useAuth();
  const displayName =
    [user?.last_name, user?.first_name].filter(Boolean).join(" ").trim() ||
    user?.email ||
    "Quản trị viên";
  const roleLabel = ROLE_LABELS[user?.role?.name] || "Quản trị viên";
  const avatar = resolveMediaUrl(user?.avatar);

  return (
    <AdminLayout title="Hồ sơ">
      <FormPage
        eyebrow="Tài khoản"
        title="Hồ sơ quản trị viên"
        description="Thông tin tài khoản đang đăng nhập trong phiên làm việc hiện tại."
        backTo="/admin"
        backLabel="Về tổng quan"
      >
        <div className="af-form">
          <div className="af-profile-summary">
            {avatar ? (
              <img className="af-profile-avatar" src={avatar} alt="" />
            ) : (
              <span className="af-profile-avatar af-profile-avatar--fallback">
                {displayName.charAt(0).toUpperCase()}
              </span>
            )}
            <div className="af-profile-name">
              <strong>{displayName}</strong>
              <span>{user?.email || "—"}</span>
            </div>
            <span className="af-status af-status--active" style={{ marginLeft: "auto" }}>
              {roleLabel}
            </span>
          </div>

          <FormSection
            title="Thông tin tài khoản"
            description="Dữ liệu được đọc từ phiên đăng nhập hiện tại."
          >
            <FormField id="profile-name" label="Họ và tên">
              <input className="af-input" value={displayName} readOnly />
            </FormField>

            <FormField id="profile-email" label="Email">
              <input className="af-input" value={user?.email || "—"} readOnly />
            </FormField>

            <FormField id="profile-phone" label="Số điện thoại">
              <input className="af-input" value={user?.phone || "—"} readOnly />
            </FormField>

            <FormField id="profile-role" label="Vai trò">
              <input className="af-input" value={roleLabel} readOnly />
            </FormField>
          </FormSection>

          <p className="af-hint">
            Chức năng cập nhật hồ sơ trực tiếp đang được hoàn thiện. Vui lòng
            liên hệ bộ phận kỹ thuật nếu cần thay đổi thông tin tài khoản.
          </p>

          <div className="af-actions">
            <div className="af-actions-left" />
            <div className="af-actions-right">
              <Link to="/admin/settings" className="af-btn af-btn--ghost">
                Cài đặt hệ thống
              </Link>
              <button type="button" className="af-btn af-btn--primary" disabled>
                Cập nhật hồ sơ
              </button>
            </div>
          </div>
        </div>
      </FormPage>
    </AdminLayout>
  );
}

export default Profile;
