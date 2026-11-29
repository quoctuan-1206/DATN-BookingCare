import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { CircleAlert } from "lucide-react";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import FormPage from "../../components/admin/forms/FormPage";
import FormSection from "../../components/admin/forms/FormSection";
import FormField from "../../components/admin/forms/FormField";
import FormActions from "../../components/admin/forms/FormActions";
import FormErrorSummary from "../../components/admin/forms/FormErrorSummary";
import FormLoading from "../../components/admin/forms/FormLoading";
import PasswordField from "../../components/admin/forms/PasswordField";
import ImageUploadField from "../../components/admin/ImageUploadField";
import {
  clearFieldError,
  focusErrorSummary,
  isBlank,
  isEmail,
} from "../../components/admin/forms/form-utils";
import doctorService from "../../services/doctor.service";
import clinicService from "../../services/clinic.service";
import specialtyService from "../../services/specialty.service";
import { getApiErrorMessage } from "../../api/axios";

function DoctorCreate() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [clinics, setClinics] = useState([]);
  const [specialties, setSpecialties] = useState([]);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState({
    last_name: "",
    first_name: "",
    email: "",
    phone: "",
    password: "123456",
    specialty_id: "",
    clinic_id: "",
    degree: "",
    position: "",
    room: "",
    avatar: "",
  });

  useEffect(() => {
    let cancelled = false;

    async function loadOptions() {
      setLoadingOptions(true);
      try {
        const [clinicsResult, specialtiesResult] = await Promise.all([
          clinicService.getClinics({ page: 1, limit: 100 }),
          specialtyService.getSpecialties({ page: 1, limit: 100 }),
        ]);

        if (cancelled) return;

        setClinics(clinicsResult.data || []);
        setSpecialties(specialtiesResult.data || []);
      } catch (error) {
        if (!cancelled) {
          toast.error(
            getApiErrorMessage(
              error,
              "Không tải được danh sách phòng khám / chuyên khoa",
            ),
          );
        }
      } finally {
        if (!cancelled) setLoadingOptions(false);
      }
    }

    loadOptions();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
    clearFieldError(setErrors, name);
  };

  const validate = () => {
    const nextErrors = {};

    if (isBlank(formData.last_name)) {
      nextErrors.last_name = "Vui lòng nhập họ của bác sĩ.";
    }

    if (isBlank(formData.first_name)) {
      nextErrors.first_name = "Vui lòng nhập tên của bác sĩ.";
    }

    if (isBlank(formData.email)) {
      nextErrors.email = "Vui lòng nhập email đăng nhập.";
    } else if (!isEmail(formData.email)) {
      nextErrors.email = "Email không đúng định dạng.";
    }

    if (isBlank(formData.password)) {
      nextErrors.password = "Vui lòng nhập mật khẩu tạm.";
    } else if (formData.password.length < 6) {
      nextErrors.password = "Mật khẩu phải có ít nhất 6 ký tự.";
    }

    if (!formData.specialty_id) {
      nextErrors.specialty_id = "Vui lòng chọn chuyên khoa.";
    }

    if (!formData.clinic_id) {
      nextErrors.clinic_id = "Vui lòng chọn cơ sở y tế.";
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      focusErrorSummary();
      return false;
    }

    return true;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading || !validate()) return;

    setLoading(true);

    try {
      const payload = {
        email: formData.email,
        password: formData.password || "123456",
        first_name: formData.first_name,
        last_name: formData.last_name,
        phone: formData.phone || undefined,
        degree: formData.degree || undefined,
        position: formData.position || undefined,
        room: formData.room || undefined,
        specialty_id: Number(formData.specialty_id),
        clinic_id: Number(formData.clinic_id),
        avatar: formData.avatar || undefined,
      };

      await doctorService.createDoctor(payload);
      toast.success("Tạo tài khoản bác sĩ thành công");
      navigate("/admin/doctors");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không tạo được bác sĩ"));
    } finally {
      setLoading(false);
    }
  };

  const hasOptions = clinics.length > 0 && specialties.length > 0;

  return (
    <AdminLayout title="Thêm bác sĩ">
      <FormPage
        eyebrow="Tạo mới"
        title="Cấp tài khoản bác sĩ"
        description="Tạo tài khoản đăng nhập và hồ sơ hành nghề cho bác sĩ mới."
        backTo="/admin/doctors"
      >
        {loadingOptions ? (
          <FormLoading rows={7} />
        ) : !hasOptions ? (
          <div className="af-empty">
            <span className="af-empty-icon">
              <CircleAlert size={23} aria-hidden="true" />
            </span>
            <h3>Cần thêm dữ liệu nền</h3>
            <p>
              Cần có ít nhất một phòng khám và một chuyên khoa đang hoạt động
              trước khi tạo tài khoản bác sĩ.
            </p>
            <div className="af-empty-actions">
              {clinics.length === 0 && (
                <Link
                  to="/admin/clinics/create"
                  className="af-btn af-btn--primary"
                >
                  Thêm phòng khám
                </Link>
              )}
              {specialties.length === 0 && (
                <Link
                  to="/admin/specialties/create"
                  className="af-btn af-btn--primary"
                >
                  Thêm chuyên khoa
                </Link>
              )}
            </div>
          </div>
        ) : (
          <form className="af-form" onSubmit={handleSubmit} noValidate>
            <FormErrorSummary errors={errors} />

            <FormSection
              title="Thông tin cá nhân"
              description="Thông tin nhận diện và tài khoản đăng nhập của bác sĩ."
            >
              <FormField
                id="last_name"
                label="Họ"
                required
                error={errors.last_name}
              >
                <input
                  className="af-input"
                  name="last_name"
                  type="text"
                  placeholder="Ví dụ: Nguyễn"
                  value={formData.last_name}
                  onChange={handleChange}
                  autoComplete="family-name"
                />
              </FormField>

              <FormField
                id="first_name"
                label="Tên"
                required
                error={errors.first_name}
              >
                <input
                  className="af-input"
                  name="first_name"
                  type="text"
                  placeholder="Ví dụ: Văn An"
                  value={formData.first_name}
                  onChange={handleChange}
                  autoComplete="given-name"
                />
              </FormField>

              <FormField
                id="email"
                label="Email đăng nhập"
                required
                error={errors.email}
                hint="Email này được dùng làm tên đăng nhập của bác sĩ."
              >
                <input
                  className="af-input"
                  name="email"
                  type="email"
                  placeholder="bs.nguyenvanan@mediute.vn"
                  value={formData.email}
                  onChange={handleChange}
                  autoComplete="email"
                />
              </FormField>

              <FormField
                id="phone"
                label="Số điện thoại"
                error={errors.phone}
                hint="Không bắt buộc. Dùng để liên hệ khi cần thiết."
              >
                <input
                  className="af-input"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  placeholder="0901 234 567"
                  value={formData.phone}
                  onChange={handleChange}
                  autoComplete="tel"
                />
              </FormField>

              <FormField
                id="password"
                label="Mật khẩu tạm"
                required
                error={errors.password}
                hint="Tối thiểu 6 ký tự. Bác sĩ nên đổi mật khẩu sau lần đăng nhập đầu tiên."
              >
                <PasswordField
                  id="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Nhập mật khẩu tạm"
                  required
                  autoComplete="new-password"
                />
              </FormField>

              <div className="af-col-span-2">
                <ImageUploadField
                  label="Ảnh đại diện"
                  inputId="avatar"
                  aspect={1}
                  shape="circle"
                  value={formData.avatar}
                  onChange={(url) =>
                    setFormData((previous) => ({ ...previous, avatar: url }))
                  }
                />
              </div>
            </FormSection>

            <FormSection
              title="Thông tin chuyên môn"
              description="Học vị, chức danh và chuyên khoa hành nghề."
            >
              <FormField id="degree" label="Học vị">
                <input
                  className="af-input"
                  name="degree"
                  type="text"
                  placeholder="Ví dụ: TS.BS"
                  value={formData.degree}
                  onChange={handleChange}
                />
              </FormField>

              <FormField id="position" label="Chức vụ">
                <input
                  className="af-input"
                  name="position"
                  type="text"
                  placeholder="Ví dụ: Bác sĩ điều trị"
                  value={formData.position}
                  onChange={handleChange}
                />
              </FormField>

              <FormField
                id="specialty_id"
                label="Chuyên khoa"
                required
                error={errors.specialty_id}
              >
                <select
                  className="af-select"
                  name="specialty_id"
                  value={formData.specialty_id}
                  onChange={handleChange}
                >
                  <option value="">Chọn chuyên khoa</option>
                  {specialties.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </FormField>
            </FormSection>

            <FormSection
              title="Thông tin làm việc"
              description="Cơ sở tiếp nhận và phòng khám của bác sĩ."
            >
              <FormField
                id="clinic_id"
                label="Cơ sở y tế"
                required
                error={errors.clinic_id}
              >
                <select
                  className="af-select"
                  name="clinic_id"
                  value={formData.clinic_id}
                  onChange={handleChange}
                >
                  <option value="">Chọn phòng khám</option>
                  {clinics.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField id="room" label="Phòng / số phòng">
                <input
                  className="af-input"
                  name="room"
                  type="text"
                  placeholder="Ví dụ: P.201"
                  value={formData.room}
                  onChange={handleChange}
                />
              </FormField>
            </FormSection>

            <FormActions
              cancelTo="/admin/doctors"
              submitLabel="Cấp tài khoản bác sĩ"
              loading={loading}
              loadingLabel="Đang tạo tài khoản..."
            />
          </form>
        )}
      </FormPage>
    </AdminLayout>
  );
}

export default DoctorCreate;
