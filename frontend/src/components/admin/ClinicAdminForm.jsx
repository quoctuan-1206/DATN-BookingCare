import FormSection from "./forms/FormSection";
import FormField from "./forms/FormField";
import FormActions from "./forms/FormActions";
import FormErrorSummary from "./forms/FormErrorSummary";
import ImageUploadField from "./ImageUploadField";
import RichTextEditor from "./RichTextEditor";

function ClinicAdminForm({
  formData,
  setFormData,
  onSubmit,
  saving,
  submitLabel,
  errors = {},
  onClearError,
}) {
  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
    onClearError?.(name);
  };

  const setContent = (name) => (value) => {
    setFormData((previous) => ({ ...previous, [name]: value }));
    onClearError?.(name);
  };

  return (
    <form className="af-form" onSubmit={onSubmit} noValidate>
      <FormErrorSummary errors={errors} />

      <FormSection
        title="Thông tin cơ bản"
        description="Thông tin nhận diện và liên hệ của cơ sở khám."
      >
        <FormField
          id="name"
          label="Tên cơ sở khám"
          required
          error={errors.name}
          className="af-col-span-2"
        >
          <input
            className="af-input"
            name="name"
            type="text"
            placeholder="Ví dụ: Phòng khám Đa khoa MediUTE"
            value={formData.name}
            onChange={handleChange}
          />
        </FormField>

        <FormField
          id="address"
          label="Địa chỉ"
          required
          error={errors.address}
          className="af-col-span-2"
        >
          <input
            className="af-input"
            name="address"
            type="text"
            placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành"
            value={formData.address}
            onChange={handleChange}
            autoComplete="street-address"
          />
        </FormField>

        <FormField id="phone" label="Số điện thoại">
          <input
            className="af-input"
            name="phone"
            type="tel"
            inputMode="tel"
            placeholder="028 1234 5678"
            value={formData.phone}
            onChange={handleChange}
            autoComplete="tel"
          />
        </FormField>

        <FormField
          id="email"
          label="Email"
          error={errors.email}
          hint="Email liên hệ hiển thị công khai trên trang cơ sở khám."
        >
          <input
            className="af-input"
            name="email"
            type="email"
            placeholder="info@clinic.vn"
            value={formData.email}
            onChange={handleChange}
            autoComplete="email"
          />
        </FormField>
      </FormSection>

      <FormSection
        title="Hình ảnh & giới thiệu"
        description="Hình ảnh và nội dung mô tả hiển thị trên trang cơ sở khám."
        columns={1}
      >
        <ImageUploadField
          label="Ảnh đại diện cơ sở khám"
          inputId="image"
          aspect={3 / 2}
          value={formData.image}
          onChange={(url) =>
            setFormData((previous) => ({ ...previous, image: url }))
          }
        />

        <RichTextEditor
          id="description"
          label="Giới thiệu"
          placeholder="Nhập nội dung giới thiệu tổng quan về cơ sở khám..."
          value={formData.description}
          onChange={setContent("description")}
        />

        <RichTextEditor
          id="specialties_content"
          label="Thế mạnh chuyên môn"
          placeholder="Mô tả các chuyên khoa, kỹ thuật hoặc dịch vụ nổi bật..."
          value={formData.specialties_content}
          onChange={setContent("specialties_content")}
        />

        <RichTextEditor
          id="equipment_content"
          label="Trang thiết bị"
          placeholder="Mô tả máy móc, công nghệ và cơ sở vật chất..."
          value={formData.equipment_content}
          onChange={setContent("equipment_content")}
        />
      </FormSection>

      <FormActions
        cancelTo="/admin/clinics"
        submitLabel={submitLabel}
        loading={saving}
        loadingLabel="Đang lưu cơ sở khám..."
      />
    </form>
  );
}

export default ClinicAdminForm;
