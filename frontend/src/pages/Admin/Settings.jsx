import AdminLayout from "../../components/admin/layout/AdminLayout";
import FormPage from "../../components/admin/forms/FormPage";
import FormSection from "../../components/admin/forms/FormSection";
import FormField from "../../components/admin/forms/FormField";

function Settings() {
  return (
    <AdminLayout title="Cài đặt">
      <FormPage
        eyebrow="Hệ thống"
        title="Cài đặt hệ thống"
        description="Thông tin chung hiển thị trên các trang công khai của MediUTE."
        backTo="/admin"
        backLabel="Về tổng quan"
      >
        <form className="af-form" onSubmit={(event) => event.preventDefault()}>
          <FormSection
            title="Thông tin chung"
            description="Các giá trị mặc định của hệ thống."
          >
            <FormField id="siteName" label="Tên hệ thống">
              <input
                id="siteName"
                className="af-input"
                type="text"
                defaultValue="MediUTE"
                readOnly
              />
            </FormField>

            <FormField id="supportEmail" label="Email hỗ trợ">
              <input
                id="supportEmail"
                className="af-input"
                type="email"
                defaultValue="support@mediute.vn"
                readOnly
              />
            </FormField>

            <FormField id="hotline" label="Hotline">
              <input
                id="hotline"
                className="af-input"
                type="text"
                defaultValue="1900 1234"
                readOnly
              />
            </FormField>

            <FormField id="address" label="Địa chỉ" className="af-col-span-2">
              <textarea
                id="address"
                className="af-textarea"
                defaultValue="TP. Hồ Chí Minh, Việt Nam"
                readOnly
              />
            </FormField>
          </FormSection>

          <p className="af-hint">
            Chức năng lưu cài đặt hệ thống đang được hoàn thiện và sẽ được kết
            nối với API cấu hình ở giai đoạn tiếp theo.
          </p>

          <div className="af-actions">
            <div className="af-actions-left" />
            <div className="af-actions-right">
              <button type="submit" className="af-btn af-btn--primary" disabled>
                Lưu cài đặt
              </button>
            </div>
          </div>
        </form>
      </FormPage>
    </AdminLayout>
  );
}

export default Settings;
