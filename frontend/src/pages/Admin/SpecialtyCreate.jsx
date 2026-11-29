import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import FormPage from "../../components/admin/forms/FormPage";
import FormSection from "../../components/admin/forms/FormSection";
import FormField from "../../components/admin/forms/FormField";
import FormActions from "../../components/admin/forms/FormActions";
import FormErrorSummary from "../../components/admin/forms/FormErrorSummary";
import ImageUploadField from "../../components/admin/ImageUploadField";
import {
  clearFieldError,
  focusErrorSummary,
  isBlank,
} from "../../components/admin/forms/form-utils";
import specialtyService from "../../services/specialty.service";
import { getApiErrorMessage } from "../../api/axios";

function SpecialtyCreate() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    image: "",
  });

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
    clearFieldError(setErrors, name);
  };

  const validate = () => {
    const nextErrors = {};

    if (isBlank(formData.name)) {
      nextErrors.name = "Vui lòng nhập tên chuyên khoa.";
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
      await specialtyService.createSpecialty({
        name: formData.name,
        description: formData.description || undefined,
        image: formData.image || undefined,
      });
      toast.success("Tạo chuyên khoa thành công");
      navigate("/admin/specialties");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không tạo được chuyên khoa"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminLayout title="Thêm chuyên khoa">
      <FormPage
        eyebrow="Tạo mới"
        title="Thêm chuyên khoa mới"
        description="Tạo chuyên khoa để phân loại bác sĩ, dịch vụ và bài viết trên hệ thống."
        backTo="/admin/specialties"
      >
        <form className="af-form" onSubmit={handleSubmit} noValidate>
          <FormErrorSummary errors={errors} />

          <FormSection
            title="Thông tin chuyên khoa"
            description="Tên, hình ảnh và mô tả hiển thị trên trang chuyên khoa."
          >
            <FormField
              id="name"
              label="Tên chuyên khoa"
              required
              error={errors.name}
              className="af-col-span-2"
            >
              <input
                className="af-input"
                name="name"
                type="text"
                placeholder="Ví dụ: Tim mạch"
                value={formData.name}
                onChange={handleChange}
              />
            </FormField>

            <ImageUploadField
              label="Ảnh chuyên khoa"
              inputId="image"
              aspect={3 / 2}
              value={formData.image}
              onChange={(url) =>
                setFormData((previous) => ({ ...previous, image: url }))
              }
            />

            <FormField
              id="description"
              label="Mô tả"
              hint="Mô tả ngắn giúp bệnh nhân hiểu phạm vi điều trị của chuyên khoa."
            >
              <textarea
                className="af-textarea"
                name="description"
                rows={6}
                placeholder="Mô tả chuyên khoa..."
                value={formData.description}
                onChange={handleChange}
              />
            </FormField>
          </FormSection>

          <FormActions
            cancelTo="/admin/specialties"
            submitLabel="Lưu chuyên khoa"
            loading={loading}
            loadingLabel="Đang lưu chuyên khoa..."
          />
        </form>
      </FormPage>
    </AdminLayout>
  );
}

export default SpecialtyCreate;
