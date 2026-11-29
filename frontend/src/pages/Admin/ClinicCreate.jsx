import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import FormPage from "../../components/admin/forms/FormPage";
import ClinicAdminForm from "../../components/admin/ClinicAdminForm";
import {
  clearFieldError,
  focusErrorSummary,
  isBlank,
  isEmail,
} from "../../components/admin/forms/form-utils";
import clinicService from "../../services/clinic.service";
import { getApiErrorMessage } from "../../api/axios";

const emptyClinic = {
  name: "",
  address: "",
  phone: "",
  email: "",
  description: "",
  specialties_content: "",
  equipment_content: "",
  image: "",
};

function ClinicCreate() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState(emptyClinic);

  const validate = () => {
    const nextErrors = {};

    if (isBlank(formData.name)) {
      nextErrors.name = "Vui lòng nhập tên cơ sở khám.";
    }

    if (isBlank(formData.address)) {
      nextErrors.address = "Vui lòng nhập địa chỉ cơ sở khám.";
    }

    if (formData.email && !isEmail(formData.email)) {
      nextErrors.email = "Email không đúng định dạng.";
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
      await clinicService.createClinic({
        ...formData,
        phone: formData.phone || undefined,
        email: formData.email || undefined,
        image: formData.image || undefined,
      });
      toast.success("Tạo cơ sở khám thành công");
      navigate("/admin/clinics");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không tạo được cơ sở khám"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout title="Thêm cơ sở khám">
      <FormPage
        eyebrow="Tạo mới"
        title="Thêm cơ sở khám mới"
        description="Nhập thông tin và biên soạn nội dung hiển thị cho cơ sở khám."
        backTo="/admin/clinics"
      >
        <ClinicAdminForm
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleSubmit}
          saving={saving}
          submitLabel="Lưu cơ sở khám"
          errors={errors}
          onClearError={(name) => clearFieldError(setErrors, name)}
        />
      </FormPage>
    </AdminLayout>
  );
}

export default ClinicCreate;
