import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import FormPage from "../../components/admin/forms/FormPage";
import FormSection from "../../components/admin/forms/FormSection";
import FormField from "../../components/admin/forms/FormField";
import FormActions from "../../components/admin/forms/FormActions";
import FormErrorSummary from "../../components/admin/forms/FormErrorSummary";
import {
  clearFieldError,
  focusErrorSummary,
  isBlank,
} from "../../components/admin/forms/form-utils";
import medicineService from "../../services/medicine.service";
import { getApiErrorMessage } from "../../api/axios";

function MedicineCreate() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState({
    name: "",
    unit: "",
    price: "",
    description: "",
  });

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
    if (loading || !validate()) return;
    setLoading(true);

    try {
      await medicineService.create({
        name: formData.name,
        unit: formData.unit || null,
        price: formData.price === "" ? null : Number(formData.price),
        description: formData.description || null,
      });
      toast.success("Thêm thuốc thành công");
      navigate("/admin/medicines");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không thêm được thuốc"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminLayout title="Thêm thuốc">
      <FormPage
        eyebrow="Tạo mới"
        title="Thêm thuốc mới"
        description="Thuốc sẽ xuất hiện trong danh mục kê đơn của bác sĩ."
        backTo="/admin/medicines"
      >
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
              hint="Ghi rõ hàm lượng nếu có, ví dụ: Paracetamol 500mg."
            >
              <input
                className="af-input"
                name="name"
                type="text"
                placeholder="Ví dụ: Paracetamol 500mg"
                value={formData.name}
                onChange={handleChange}
              />
            </FormField>

            <FormField id="unit" label="Đơn vị">
              <input
                className="af-input"
                name="unit"
                type="text"
                placeholder="Ví dụ: viên, chai, gói"
                value={formData.unit}
                onChange={handleChange}
              />
            </FormField>

            <FormField
              id="price"
              label="Giá tham khảo"
              error={errors.price}
              hint="Đơn vị tính bằng đồng Việt Nam."
            >
              <div className="af-input-affix">
                <input
                  id="price"
                  className="af-input"
                  name="price"
                  type="number"
                  min={0}
                  step={100}
                  placeholder="1500"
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
                placeholder="Ví dụ: Hạ sốt, giảm đau..."
                value={formData.description}
                onChange={handleChange}
              />
            </FormField>
          </FormSection>

          <FormActions
            cancelTo="/admin/medicines"
            submitLabel="Lưu thuốc"
            loading={loading}
            loadingLabel="Đang lưu thuốc..."
          />
        </form>
      </FormPage>
    </AdminLayout>
  );
}

export default MedicineCreate;
