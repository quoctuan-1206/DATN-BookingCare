import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import FormPage from "../../components/admin/forms/FormPage";
import FormSection from "../../components/admin/forms/FormSection";
import FormField from "../../components/admin/forms/FormField";
import { useAuth } from "../../context/auth-context";
import authService from "../../services/auth.service";
import { getApiErrorMessage } from "../../api/axios";
import { resolveMediaUrl } from "../../utils/media";
import { toProfileForm, toProfilePayload } from "../../utils/profile-form.js";

const ROLE_LABELS = {
  Admin: "Quản trị viên",
  STAFF: "Nhân viên cận lâm sàng",
  Doctor: "Bác sĩ",
  Patient: "Bệnh nhân",
};

function Profile() {
  const { user, loading, updateCurrentUser } = useAuth();
  const [form, setForm] = useState(() => toProfileForm(user));
  const [syncedUser, setSyncedUser] = useState(null);
  const [saving, setSaving] = useState(false);

  // Đồng bộ form khi user được tải lại từ /auth/me hoặc sau khi lưu.
  if (user !== syncedUser) {
    setSyncedUser(user);
    if (user) setForm(toProfileForm(user));
  }

  const displayName =
    [user?.last_name, user?.first_name].filter(Boolean).join(" ").trim() ||
    user?.email ||
    "Quản trị viên";
  const roleLabel = ROLE_LABELS[user?.role?.name] || "Quản trị viên";
  const avatar = resolveMediaUrl(user?.avatar);

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.last_name.trim() || !form.first_name.trim()) {
      toast.error("Họ và tên không được để trống");
      return;
    }

    setSaving(true);
    try {
      const response = await authService.updateProfile(toProfilePayload(form));
      const updatedUser = response.data?.data;
      if (updatedUser) updateCurrentUser(updatedUser);
      toast.success("Đã cập nhật hồ sơ quản trị viên");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không cập nhật được hồ sơ"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout title="Hồ sơ">
      <FormPage
        eyebrow="Tài khoản"
        title="Hồ sơ quản trị viên"
        description="Thông tin tài khoản đang đăng nhập trong phiên làm việc hiện tại."
        backTo="/admin"
        backLabel="Về tổng quan"
      >
        <form className="af-form" onSubmit={handleSubmit}>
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
            description="Email và vai trò được quản lý bởi hệ thống, không thể chỉnh sửa tại đây."
          >
            <FormField id="profile-last-name" label="Họ">
              <input
                id="profile-last-name"
                className="af-input"
                type="text"
                value={form.last_name}
                onChange={(event) => updateField("last_name", event.target.value)}
                maxLength={100}
                disabled={loading || saving}
                required
              />
            </FormField>

            <FormField id="profile-first-name" label="Tên">
              <input
                id="profile-first-name"
                className="af-input"
                type="text"
                value={form.first_name}
                onChange={(event) => updateField("first_name", event.target.value)}
                maxLength={100}
                disabled={loading || saving}
                required
              />
            </FormField>

            <FormField id="profile-email" label="Email">
              <input
                id="profile-email"
                className="af-input"
                type="email"
                value={user?.email || ""}
                readOnly
              />
            </FormField>

            <FormField id="profile-role" label="Vai trò">
              <input id="profile-role" className="af-input" value={roleLabel} readOnly />
            </FormField>

            <FormField id="profile-phone" label="Số điện thoại">
              <input
                id="profile-phone"
                className="af-input"
                type="tel"
                value={form.phone}
                onChange={(event) => updateField("phone", event.target.value)}
                maxLength={20}
                disabled={loading || saving}
                placeholder="0901 234 567"
              />
            </FormField>

            <FormField id="profile-gender" label="Giới tính">
              <select
                id="profile-gender"
                className="af-input"
                value={form.gender}
                onChange={(event) => updateField("gender", event.target.value)}
                disabled={loading || saving}
              >
                <option value="">Chưa chọn</option>
                <option value="Male">Nam</option>
                <option value="Female">Nữ</option>
                <option value="Other">Khác</option>
              </select>
            </FormField>

            <FormField id="profile-date-of-birth" label="Ngày sinh">
              <input
                id="profile-date-of-birth"
                className="af-input"
                type="date"
                value={form.date_of_birth}
                onChange={(event) => updateField("date_of_birth", event.target.value)}
                disabled={loading || saving}
              />
            </FormField>

            <FormField id="profile-address" label="Địa chỉ" className="af-col-span-2">
              <textarea
                id="profile-address"
                className="af-textarea"
                value={form.address}
                onChange={(event) => updateField("address", event.target.value)}
                maxLength={255}
                rows={3}
                disabled={loading || saving}
                placeholder="TP. Hồ Chí Minh, Việt Nam"
              />
            </FormField>
          </FormSection>

          <p className="af-hint">
            Thay đổi sẽ được cập nhật ngay vào tài khoản đang đăng nhập.
          </p>

          <div className="af-actions">
            <div className="af-actions-left" />
            <div className="af-actions-right">
              <Link to="/admin/settings" className="af-btn af-btn--ghost">
                Cài đặt hệ thống
              </Link>
              <button
                type="submit"
                className="af-btn af-btn--primary"
                disabled={loading || saving}
              >
                {saving ? "Đang lưu..." : "Lưu thay đổi"}
              </button>
            </div>
          </div>
        </form>
      </FormPage>
    </AdminLayout>
  );
}

export default Profile;
