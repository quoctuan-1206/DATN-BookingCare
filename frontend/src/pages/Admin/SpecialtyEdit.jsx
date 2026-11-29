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
import specialtyService from "../../services/specialty.service";
import { getApiErrorMessage } from "../../api/axios";

function SpecialtyEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    image: "",
  });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const specialty = await specialtyService.getSpecialtyById(id);
        if (cancelled) return;
        setFormData({
          name: specialty.name || "",
          description: specialty.description || "",
          image: specialty.image || "",
        });
      } catch (error) {
        if (!cancelled) {
          toast.error(
            getApiErrorMessage(error, "Không tải được chuyên khoa"),
          );
          navigate("/admin/specialties");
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
    if (saving || !validate()) return;
    setSaving(true);

    try {
      await specialtyService.updateSpecialty(id, {
        name: formData.name,
        description: formData.description || undefined,
        image: formData.image || undefined,
      });
      toast.success("Đã cập nhật chuyên khoa");
      navigate("/admin/specialties");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không cập nhật được chuyên khoa"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout title="Sửa chuyên khoa">
      <FormPage
        eyebrow="Chỉnh sửa"
        title="Sửa chuyên khoa"
        description="Cập nhật tên, hình ảnh và mô tả của chuyên khoa."
        backTo="/admin/specialties"
      >
        {loading ? (
          <FormLoading rows={4} />
        ) : (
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
                  value={formData.description}
                  onChange={handleChange}
                />
              </FormField>
            </FormSection>

            <FormActions
              cancelTo="/admin/specialties"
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

export default SpecialtyEdit;
