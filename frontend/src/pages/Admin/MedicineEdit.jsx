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
import {
  clearFieldError,
  focusErrorSummary,
  isBlank,
} from "../../components/admin/forms/form-utils";
import medicineService from "../../services/medicine.service";
import { getApiErrorMessage } from "../../api/axios";

function MedicineEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState({
    name: "",
    unit: "",
    price: "",
    description: "",
  });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const medicine = await medicineService.getById(id);
        if (cancelled) return;
        setFormData({
          name: medicine.name || "",
          unit: medicine.unit || "",
          price: medicine.price != null ? String(medicine.price) : "",
          description: medicine.description || "",
        });
      } catch (error) {
        if (!cancelled) {
          toast.error(getApiErrorMessage(error, "Không tải được thuốc"));
          navigate("/admin/medicines");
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
      nextErrors.name = "Vui lòng nhập tên thuốc.";
    }

    if (formData.price !== "" && Number(formData.price) < 0) {
      nextErrors.price = "Giá thuốc không được âm.";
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
      await medicineService.update(id, {
        name: formData.name,
        unit: formData.unit || null,
        price: formData.price === "" ? null : Number(formData.price),
        description: formData.description || null,
      });
      toast.success("Đã cập nhật thuốc");
      navigate("/admin/medicines");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không cập nhật được thuốc"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout title="Sửa thuốc">
      <FormPage
        eyebrow="Chỉnh sửa"
        title="Sửa thuốc"
        description="Cập nhật thông tin thuốc trong danh mục kê đơn."
        backTo="/admin/medicines"
      >
        {loading ? (
          <FormLoading rows={4} />
        ) : (
          <form className="af-form" onSubmit={handleSubmit} noValidate>
            <FormErrorSummary errors={errors} />

            <FormSection
              title="Thông tin thuốc"
              description="Tên, đơn vị tính và giá tham khảo của thuốc."
            >
              <FormField
                id="name"
                label="Tên thuốc"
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

              <FormField id="unit" label="Đơn vị">
                <input
                  className="af-input"
                  name="unit"
                  type="text"
                  value={formData.unit}
                  onChange={handleChange}
                />
              </FormField>

              <FormField id="price" label="Giá tham khảo" error={errors.price}>
                <div className="af-input-affix">
                  <input
                    id="price"
                    className="af-input"
                    name="price"
                    type="number"
                    min={0}
                    step={100}
                    value={formData.price}
                    onChange={handleChange}
                  />
                  <span>VNĐ</span>
                </div>
              </FormField>

              <FormField
                id="description"
                label="Mô tả / công dụng"
                className="af-col-span-2"
              >
                <textarea
                  className="af-textarea"
                  name="description"
                  rows={5}
                  value={formData.description}
                  onChange={handleChange}
                />
              </FormField>
            </FormSection>

            <FormActions
              cancelTo="/admin/medicines"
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

export default MedicineEdit;
