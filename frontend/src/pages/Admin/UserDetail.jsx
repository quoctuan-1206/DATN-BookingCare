import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { CircleAlert } from "lucide-react";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import FormPage from "../../components/admin/forms/FormPage";
import FormSection from "../../components/admin/forms/FormSection";
import FormField from "../../components/admin/forms/FormField";
import FormLoading from "../../components/admin/forms/FormLoading";
import userService from "../../services/user.service";
import clinicService from "../../services/clinic.service";
import { getApiErrorMessage } from "../../api/axios";

const roleLabel = {
  Admin: "Admin",
  Doctor: "Bác sĩ",
  Patient: "Bệnh nhân",
  Receptionist: "Tiếp tân",
  STAFF: "Nhân viên xét nghiệm",
};

const genderLabel = {
  Male: "Nam",
  Female: "Nữ",
  Other: "Khác",
};

function formatDate(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleDateString("vi-VN");
  } catch {
    return "—";
  }
}

function UserDetail() {
  const { id } = useParams();
  const [user, setUser] = useState(null);
  const [appliedKey, setAppliedKey] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [toggling, setToggling] = useState(false);
  const [clinics, setClinics] = useState([]);
  const [clinicId, setClinicId] = useState("");
  const [savingClinic, setSavingClinic] = useState(false);

  const requestKey = `${id}|${reloadToken}`;
  const loading = appliedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;

    userService
      .getUserById(id)
      .then((data) => {
        if (cancelled) return;
        setUser(data);
        setClinicId(data.clinic_id ? String(data.clinic_id) : "");
        setAppliedKey(requestKey);
      })
      .catch((error) => {
        if (cancelled) return;
        setUser(null);
        toast.error(
          getApiErrorMessage(error, "Không tải được thông tin người dùng"),
        );
        setAppliedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [id, requestKey]);

  useEffect(() => {
    clinicService
      .getClinics({ page: 1, limit: 100 })
      .then((result) =>
        setClinics(
          (result.data || []).filter((clinic) => clinic.is_active !== false),
        ),
      )
      .catch(() => setClinics([]));
  }, []);

  const saveClinic = async (event) => {
    event.preventDefault();
    if (!user || user.role !== "STAFF" || savingClinic) return;
    setSavingClinic(true);
    try {
      await userService.assignStaffClinic(
        user.id,
        clinicId ? Number(clinicId) : null,
      );
      toast.success("Đã cập nhật cơ sở làm việc");
      setReloadToken((token) => token + 1);
    } catch (error) {
      toast.error(
        getApiErrorMessage(error, "Không cập nhật được cơ sở làm việc"),
      );
    } finally {
      setSavingClinic(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!user) return;

    const nextActive = user.status !== "active";
    const action = nextActive ? "mở khóa" : "khóa";
    const ok = window.confirm(
      `Bạn có chắc muốn ${action} tài khoản "${user.name}"?`,
    );
    if (!ok) return;

    setToggling(true);
    try {
      await userService.updateUserStatus(user.id, nextActive);
      toast.success(nextActive ? "Đã mở khóa tài khoản" : "Đã khóa tài khoản");
      setReloadToken((token) => token + 1);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không cập nhật được trạng thái"));
    } finally {
      setToggling(false);
    }
  };

  return (
    <AdminLayout title="Chi tiết người dùng">
      <FormPage
        eyebrow="Người dùng"
        title={user?.name || "Chi tiết người dùng"}
        description={
          user?.email || "Thông tin tài khoản và phân công công việc."
        }
        backTo="/admin/users"
        backLabel="Quay lại danh sách"
      >
        {loading ? (
          <FormLoading rows={8} />
        ) : !user ? (
          <div className="af-empty">
            <span className="af-empty-icon">
              <CircleAlert size={23} aria-hidden="true" />
            </span>
            <h3>Không tìm thấy người dùng</h3>
            <p>Tài khoản có thể đã bị xóa hoặc không còn tồn tại.</p>
            <div className="af-empty-actions">
              <Link to="/admin/users" className="af-btn af-btn--primary">
                Về danh sách người dùng
              </Link>
            </div>
          </div>
        ) : (
          <div className="af-form">
            <div className="af-profile-summary">
              <img
                className="af-profile-avatar"
                src={user.avatar}
                alt={user.name}
              />
              <div className="af-profile-name">
                <strong>{user.name}</strong>
                <span>{user.email}</span>
              </div>
              <span
                className={`af-status ${
                  user.status === "active"
                    ? "af-status--active"
                    : "af-status--inactive"
                }`}
                style={{ marginLeft: "auto" }}
              >
                {user.status === "active" ? "Hoạt động" : "Tạm khóa"}
              </span>
            </div>

            <FormSection
              title="Thông tin tài khoản"
              description="Các thông tin định danh hiện có trên hệ thống."
            >
              <FormField id="user-role" label="Vai trò">
                <input
                  className="af-input"
                  value={roleLabel[user.role] || user.role || "—"}
                  readOnly
                />
              </FormField>

              <FormField id="user-phone" label="Số điện thoại">
                <input
                  className="af-input"
                  value={user.phone || "—"}
                  readOnly
                />
              </FormField>

              <FormField id="user-gender" label="Giới tính">
                <input
                  className="af-input"
                  value={genderLabel[user.gender] || user.gender || "—"}
                  readOnly
                />
              </FormField>

              <FormField id="user-dob" label="Ngày sinh">
                <input
                  className="af-input"
                  value={formatDate(user.date_of_birth)}
                  readOnly
                />
              </FormField>

              <FormField
                id="user-address"
                label="Địa chỉ"
                className="af-col-span-2"
              >
                <input
                  className="af-input"
                  value={user.address || "—"}
                  readOnly
                />
              </FormField>

              <FormField id="user-created" label="Ngày tạo">
                <input
                  className="af-input"
                  value={formatDate(user.created_at)}
                  readOnly
                />
              </FormField>

              {user.doctor_profile && (
                <FormField
                  id="user-doctor-profile"
                  label="Hồ sơ bác sĩ"
                  className="af-col-span-2"
                >
                  <input
                    className="af-input"
                    value={`${user.doctor_profile.position || "Bác sĩ"} · ${
                      user.doctor_profile.degree || "—"
                    } · ${user.doctor_profile.experience_years ?? 0} năm KN`}
                    readOnly
                  />
                </FormField>
              )}
            </FormSection>

            {user.role === "STAFF" && (
              <FormSection
                title="Phân công công việc"
                description="Chọn cơ sở làm việc cho nhân viên xét nghiệm."
                columns={1}
              >
                <form
                  className="af-form af-form--compact"
                  onSubmit={saveClinic}
                >
                  <FormField id="staff-clinic" label="Cơ sở làm việc">
                    <select
                      className="af-select"
                      value={clinicId}
                      onChange={(event) => setClinicId(event.target.value)}
                    >
                      <option value="">Chưa phân công</option>
                      {clinics.map((clinic) => (
                        <option key={clinic.id} value={clinic.id}>
                          {clinic.name}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <div className="af-inline-save">
                    <button
                      type="submit"
                      className="af-btn af-btn--primary"
                      disabled={savingClinic}
                    >
                      {savingClinic && (
                        <span className="af-spinner" aria-hidden="true" />
                      )}
                      {savingClinic ? "Đang lưu..." : "Lưu cơ sở"}
                    </button>
                  </div>
                </form>
              </FormSection>
            )}

            <div className="af-actions">
              <div className="af-actions-left">
                <button
                  type="button"
                  className={`af-btn ${
                    user.status === "active"
                      ? "af-btn--danger"
                      : "af-btn--primary"
                  }`}
                  onClick={handleToggleStatus}
                  disabled={toggling}
                >
                  {toggling
                    ? "Đang xử lý..."
                    : user.status === "active"
                      ? "Khóa tài khoản"
                      : "Mở khóa tài khoản"}
                </button>
              </div>
              <div className="af-actions-right">
                <Link to="/admin/users" className="af-btn af-btn--ghost">
                  Quay lại danh sách
                </Link>
              </div>
            </div>
          </div>
        )}
      </FormPage>
    </AdminLayout>
  );
}

export default UserDetail;
