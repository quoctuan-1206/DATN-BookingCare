import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import FormPage from "../../components/admin/forms/FormPage";
import FormLoading from "../../components/admin/forms/FormLoading";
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

function ClinicEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState(emptyClinic);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const clinic = await clinicService.getClinicById(id);
        if (!cancelled) {
          setFormData({
            name: clinic.name || "",
            address: clinic.address || "",
            phone: clinic.phone || "",
            email: clinic.email || "",
            description: clinic.description || "",
            specialties_content: clinic.specialties_content || "",
            equipment_content: clinic.equipment_content || "",
            image: clinic.image || "",
          });
        }
      } catch (error) {
        if (!cancelled) {
          toast.error(getApiErrorMessage(error, "Không tải được cơ sở khám"));
          navigate("/admin/clinics");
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
      await clinicService.updateClinic(id, {
        ...formData,
        phone: formData.phone || null,
        email: formData.email || null,
        image: formData.image || null,
      });
      toast.success("Đã cập nhật cơ sở khám");
      navigate("/admin/clinics");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không cập nhật được cơ sở khám"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout title="Sửa cơ sở khám">
      <FormPage
        eyebrow="Chỉnh sửa"
        title="Sửa cơ sở khám"
        description="Cập nhật thông tin và nội dung hiển thị của cơ sở khám."
        backTo="/admin/clinics"
      >
        {loading ? (
          <FormLoading rows={8} />
        ) : (
          <ClinicAdminForm
            formData={formData}
            setFormData={setFormData}
            onSubmit={handleSubmit}
            saving={saving}
            submitLabel="Lưu thay đổi"
            errors={errors}
            onClearError={(name) => clearFieldError(setErrors, name)}
          />
        )}
      </FormPage>
    </AdminLayout>
  );
}

export default ClinicEdit;
