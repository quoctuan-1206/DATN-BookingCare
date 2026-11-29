import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import FormPage from "../../components/admin/forms/FormPage";
import FormSection from "../../components/admin/forms/FormSection";
import FormField from "../../components/admin/forms/FormField";
import FormActions from "../../components/admin/forms/FormActions";
import FormErrorSummary from "../../components/admin/forms/FormErrorSummary";
import FormLoading from "../../components/admin/forms/FormLoading";
import ImageUploadField from "../../components/admin/ImageUploadField";
import {
  clearFieldError,
  focusErrorSummary,
  isBlank,
} from "../../components/admin/forms/form-utils";
import doctorService from "../../services/doctor.service";
import { getApiErrorMessage } from "../../api/axios";

function DoctorEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState({
    last_name: "",
    first_name: "",
    phone: "",
    degree: "",
    position: "",
    biography: "",
    avatar: "",
  });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const doctor = await doctorService.getDoctorById(id);
        if (cancelled) return;
        setFormData({
          last_name: doctor.last_name || "",
          first_name: doctor.first_name || "",
          phone: doctor.phone || "",
          degree: doctor.degree || "",
          position: doctor.position || "",
          biography: doctor.biography || "",
          avatar: doctor.avatar || doctor.image || "",
        });
      } catch (error) {
        if (!cancelled) {
          toast.error(getApiErrorMessage(error, "Không tải được bác sĩ"));
          navigate("/admin/doctors");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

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

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      focusErrorSummary();
      return false;
    }

    return true;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving || !validate()) return;
    setSaving(true);

    try {
      await doctorService.updateDoctor(id, {
        last_name: formData.last_name,
        first_name: formData.first_name,
        phone: formData.phone || undefined,
        degree: formData.degree || undefined,
        position: formData.position || undefined,
        biography: formData.biography || undefined,
        avatar: formData.avatar || undefined,
      });
      toast.success("Đã cập nhật bác sĩ");
      navigate("/admin/doctors");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không cập nhật được bác sĩ"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout title="Sửa bác sĩ">
      <FormPage
        eyebrow="Chỉnh sửa"
        title="Sửa thông tin bác sĩ"
        description="Cập nhật hồ sơ, thông tin chuyên môn và ảnh đại diện của bác sĩ."
        backTo="/admin/doctors"
      >
        {loading ? (
          <FormLoading rows={6} />
        ) : (
          <form className="af-form" onSubmit={handleSubmit} noValidate>
            <FormErrorSummary errors={errors} />

            <FormSection
              title="Thông tin cá nhân"
              description="Thông tin nhận diện và liên hệ của bác sĩ."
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
                  value={formData.first_name}
                  onChange={handleChange}
                  autoComplete="given-name"
                />
              </FormField>

              <FormField id="phone" label="Số điện thoại">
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
              description="Học vị và chức danh hiển thị trên hồ sơ bác sĩ."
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

              <FormField id="position" label="Chức danh">
                <input
                  className="af-input"
                  name="position"
                  type="text"
                  placeholder="Ví dụ: Bác sĩ điều trị"
                  value={formData.position}
                  onChange={handleChange}
                />
              </FormField>
            </FormSection>

            <FormSection
              title="Giới thiệu"
              description="Thông tin tóm tắt về kinh nghiệm và chuyên môn."
              columns={1}
            >
              <FormField id="biography" label="Tiểu sử">
                <textarea
                  className="af-textarea"
                  name="biography"
                  rows={6}
                  placeholder="Tóm tắt quá trình đào tạo, kinh nghiệm và thế mạnh chuyên môn..."
                  value={formData.biography}
                  onChange={handleChange}
                />
              </FormField>
            </FormSection>

            <FormActions
              cancelTo="/admin/doctors"
              submitLabel="Lưu thay đổi"
              loading={saving}
              loadingLabel="Đang lưu thay đổi..."
            />
          </form>
        )}
      </FormPage>
    </AdminLayout>
  );
}

export default DoctorEdit;
