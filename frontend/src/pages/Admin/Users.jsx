import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { X } from "lucide-react";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import FormField from "../../components/admin/forms/FormField";
import FormActions from "../../components/admin/forms/FormActions";
import FormErrorSummary from "../../components/admin/forms/FormErrorSummary";
import PasswordField from "../../components/admin/forms/PasswordField";
import StatusBadge from "../../components/ui/StatusBadge";
import PanelState from "../../components/ui/PanelState";
import {
  clearFieldError,
  focusErrorSummary,
  isBlank,
  isEmail,
} from "../../components/admin/forms/form-utils";
import userService from "../../services/user.service";
import clinicService from "../../services/clinic.service";
import { getApiErrorMessage } from "../../api/axios";

const roleClass = {
  Admin: "admin",
  Doctor: "doctor",
  Patient: "patient",
  Receptionist: "patient",
  STAFF: "doctor",
};

const roleLabel = {
  Admin: "Admin",
  Doctor: "Bác sĩ",
  Patient: "Bệnh nhân",
  Receptionist: "Tiếp tân",
  STAFF: "Nhân viên xét nghiệm",
};

function Users() {
  const [users, setUsers] = useState([]);
  const [appliedKey, setAppliedKey] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [clinicId, setClinicId] = useState("");
  const [clinics, setClinics] = useState([]);
  const [filters, setFilters] = useState({
    search: "",
    role: "",
    status: "",
    clinic_id: "",
    unassigned: false,
  });
  const [showStaffForm, setShowStaffForm] = useState(false);
  const [creatingStaff, setCreatingStaff] = useState(false);
  const [staffErrors, setStaffErrors] = useState({});
  const [staffForm, setStaffForm] = useState({ email: "", password: "", first_name: "", last_name: "", phone: "", clinic_id: "" });
  const [error, setError] = useState("");

  const requestKey = `${JSON.stringify(filters)}|${reloadToken}`;
  const loading = appliedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    const params = { page: 1, limit: 100 };
    if (filters.search.trim()) params.search = filters.search.trim();
    if (filters.role) params.role = filters.role;
    if (filters.status === "active") params.is_active = "true";
    if (filters.status === "inactive") params.is_active = "false";
    if (filters.clinic_id) params.clinic_id = filters.clinic_id;
    if (filters.unassigned) params.unassigned = "true";

    userService
      .getUsers(params)
      .then((result) => {
        if (cancelled) return;
        setUsers(result.data);
        setError("");
        setAppliedKey(requestKey);
      })
      .catch((error) => {
        if (cancelled) return;
        setError(getApiErrorMessage(error, "Không tải được danh sách người dùng"));
        setUsers([]);
        setAppliedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [filters, requestKey]);

  useEffect(() => {
    clinicService.getClinics({ page: 1, limit: 100 })
      .then((result) => setClinics((result.data || []).filter((clinic) => clinic.is_active !== false)))
      .catch(() => setClinics([]));
  }, []);

  const applyFilters = () => {
    setFilters({ search, role, status, clinic_id: clinicId === "unassigned" ? "" : clinicId, unassigned: clinicId === "unassigned" });
  };

  const handleToggleStatus = async (user) => {
    const nextActive = user.status !== "active";
    const action = nextActive ? "mở khóa" : "khóa";
    const ok = window.confirm(
      `Bạn có chắc muốn ${action} tài khoản "${user.name}"?`,
    );
    if (!ok) return;

    try {
      await userService.updateUserStatus(user.id, nextActive);
      toast.success(nextActive ? "Đã mở khóa tài khoản" : "Đã khóa tài khoản");
      setReloadToken((token) => token + 1);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không cập nhật được trạng thái"));
    }
  };

  const updateStaffField = (field, value) => {
    setStaffForm((current) => ({ ...current, [field]: value }));
    clearFieldError(setStaffErrors, field);
  };

  const handleCreateStaff = async (event) => {
    event.preventDefault();
    if (creatingStaff) return;

    const nextErrors = {};

    if (isBlank(staffForm.last_name)) {
      nextErrors.last_name = "Vui lòng nhập họ.";
    }
    if (isBlank(staffForm.first_name)) {
      nextErrors.first_name = "Vui lòng nhập tên.";
    }
    if (isBlank(staffForm.email)) {
      nextErrors.email = "Vui lòng nhập email.";
    } else if (!isEmail(staffForm.email)) {
      nextErrors.email = "Email không đúng định dạng.";
    }
    if (isBlank(staffForm.password)) {
      nextErrors.password = "Vui lòng nhập mật khẩu.";
    } else if (staffForm.password.length < 6) {
      nextErrors.password = "Mật khẩu phải có ít nhất 6 ký tự.";
    }

    setStaffErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      focusErrorSummary();
      return;
    }

    setCreatingStaff(true);
    try {
      await userService.createStaff({ ...staffForm, clinic_id: staffForm.clinic_id ? Number(staffForm.clinic_id) : null, phone: staffForm.phone || null });
      setStaffForm({ email: "", password: "", first_name: "", last_name: "", phone: "", clinic_id: "" });
      setStaffErrors({});
      setShowStaffForm(false);
      toast.success("Đã tạo tài khoản STAFF");
      setReloadToken((token) => token + 1);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không tạo được tài khoản STAFF"));
    } finally {
      setCreatingStaff(false);
    }
  };

  return (
    <AdminLayout title="Người dùng">
      <div className="admin-page">
        <div className="admin-page-header">
          <div>
            <h2>Quản lý người dùng</h2>
            <p>Xem, tìm kiếm và khóa/mở tài khoản</p>
          </div>
          <button type="button" className="admin-btn admin-btn-primary" onClick={() => setShowStaffForm((value) => !value)}>
            {showStaffForm ? "Đóng" : "Thêm STAFF"}
          </button>
        </div>

        {showStaffForm && (
          <div className="dashboard-card af-inline-form-card">
            <div className="af-inline-form-head">
              <div>
                <h3>Tạo nhân viên xét nghiệm</h3>
                <p>
                  Cấp tài khoản STAFF và phân công cơ sở làm việc nếu cần.
                </p>
              </div>
              <button
                type="button"
                className="af-icon-btn"
                aria-label="Đóng biểu mẫu tạo nhân viên"
                onClick={() => {
                  setShowStaffForm(false);
                  setStaffErrors({});
                }}
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>

            <form
              className="af-form af-form--compact"
              onSubmit={handleCreateStaff}
              noValidate
            >
              <FormErrorSummary errors={staffErrors} />

              <div className="af-grid af-grid--2">
                <FormField
                  id="last_name"
                  label="Họ"
                  required
                  error={staffErrors.last_name}
                >
                  <input
                    className="af-input"
                    value={staffForm.last_name}
                    onChange={(event) =>
                      updateStaffField("last_name", event.target.value)
                    }
                    placeholder="Ví dụ: Nguyễn"
                    autoComplete="family-name"
                  />
                </FormField>

                <FormField
                  id="first_name"
                  label="Tên"
                  required
                  error={staffErrors.first_name}
                >
                  <input
                    className="af-input"
                    value={staffForm.first_name}
                    onChange={(event) =>
                      updateStaffField("first_name", event.target.value)
                    }
                    placeholder="Ví dụ: Văn An"
                    autoComplete="given-name"
                  />
                </FormField>

                <FormField
                  id="email"
                  label="Email"
                  required
                  error={staffErrors.email}
                >
                  <input
                    className="af-input"
                    type="email"
                    value={staffForm.email}
                    onChange={(event) =>
                      updateStaffField("email", event.target.value)
                    }
                    placeholder="nhanvien@mediute.vn"
                    autoComplete="email"
                  />
                </FormField>

                <FormField id="phone" label="Số điện thoại">
                  <input
                    className="af-input"
                    type="tel"
                    inputMode="tel"
                    value={staffForm.phone}
                    onChange={(event) =>
                      updateStaffField("phone", event.target.value)
                    }
                    placeholder="0901 234 567"
                    autoComplete="tel"
                  />
                </FormField>

                <FormField
                  id="password"
                  label="Mật khẩu"
                  required
                  error={staffErrors.password}
                  hint="Tối thiểu 6 ký tự."
                >
                  <PasswordField
                    id="password"
                    value={staffForm.password}
                    onChange={(event) =>
                      updateStaffField("password", event.target.value)
                    }
                    placeholder="Nhập mật khẩu"
                    required
                    autoComplete="new-password"
                  />
                </FormField>

                <FormField id="clinic_id" label="Cơ sở làm việc">
                  <select
                    className="af-select"
                    value={staffForm.clinic_id}
                    onChange={(event) =>
                      updateStaffField("clinic_id", event.target.value)
                    }
                  >
                    <option value="">Chưa phân công</option>
                    {clinics.map((clinic) => (
                      <option key={clinic.id} value={clinic.id}>
                        {clinic.name}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <FormActions
                cancelLabel="Đóng"
                onCancel={() => {
                  setShowStaffForm(false);
                  setStaffErrors({});
                }}
                submitLabel="Tạo tài khoản"
                loading={creatingStaff}
                loadingLabel="Đang tạo tài khoản..."
              />
            </form>
          </div>
        )}

        <div className="dashboard-card">
          <div className="admin-toolbar">
            <input
              className="admin-input"
              type="text"
              placeholder="Tìm theo tên, email, SĐT..."
              aria-label="Tìm người dùng theo tên, email hoặc số điện thoại"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") applyFilters();
              }}
            />
            <select
              className="admin-select"
              style={{ maxWidth: 180 }}
              value={role}
              aria-label="Lọc theo vai trò"
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="">Tất cả vai trò</option>
              <option value="Admin">Admin</option>
              <option value="Doctor">Bác sĩ</option>
              <option value="Patient">Bệnh nhân</option>
              <option value="Receptionist">Tiếp tân</option>
              <option value="STAFF">Nhân viên xét nghiệm</option>
            </select>
            <select
              className="admin-select"
              style={{ maxWidth: 160 }}
              value={status}
              aria-label="Lọc theo trạng thái tài khoản"
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="active">Hoạt động</option>
              <option value="inactive">Tạm khóa</option>
            </select>
            <select className="admin-select" style={{ maxWidth: 220 }} value={clinicId} aria-label="Lọc theo cơ sở" onChange={(event) => setClinicId(event.target.value)}>
              <option value="">Tất cả cơ sở</option>
              <option value="unassigned">Chưa phân công cơ sở</option>
              {clinics.map((clinic) => <option key={clinic.id} value={clinic.id}>{clinic.name}</option>)}
            </select>
            <button
              type="button"
              className="admin-btn admin-btn-primary"
              onClick={applyFilters}
            >
              Tìm
            </button>
          </div>

          <div className="table-wrapper">
            {loading ? (
              <PanelState variant="loading" />
            ) : error ? (
              <PanelState
                variant="error"
                title="Không tải được người dùng"
                description={error}
                onRetry={() => setReloadToken((token) => token + 1)}
              />
            ) : users.length === 0 ? (
              <PanelState
                title="Không tìm thấy người dùng"
                description="Thử thay đổi bộ lọc hoặc từ khóa"
              />
            ) : (
              <table className="admin-table">
                <caption className="sr-only">Danh sách người dùng</caption>
                <thead>
                  <tr>
                    <th scope="col">Người dùng</th>
                    <th scope="col">Vai trò</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <div className="table-user">
                          <img
                            className="table-avatar"
                            src={user.avatar}
                            alt={user.name}
                          />
                          <div className="table-user-info">
                            <strong>{user.name}</strong>
                            <span>{user.email}</span>
                            {user.role === "STAFF" && <span>{user.clinic?.name || "Chưa phân công"}</span>}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span
                          className={`role ${roleClass[user.role] || "patient"}`}
                        >
                          {roleLabel[user.role] || user.role}
                        </span>
                      </td>
                      <td>
                        <StatusBadge
                          tone={user.status === "active" ? "success" : "danger"}
                          label={user.status === "active" ? "Hoạt động" : "Tạm khóa"}
                        />
                      </td>
                      <td style={{ display: "flex", gap: 8 }}>
                        <Link
                          to={`/admin/users/${user.id}`}
                          className="admin-btn admin-btn-secondary"
                        >
                          Xem
                        </Link>
                        <button
                          type="button"
                          className={`admin-btn ${
                            user.status === "active"
                              ? "admin-btn-danger"
                              : "admin-btn-primary"
                          }`}
                          onClick={() => handleToggleStatus(user)}
                        >
                          {user.status === "active" ? "Khóa" : "Mở khóa"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

export default Users;
