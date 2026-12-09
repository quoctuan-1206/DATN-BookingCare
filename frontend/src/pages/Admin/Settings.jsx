import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import FormPage from "../../components/admin/forms/FormPage";
import FormSection from "../../components/admin/forms/FormSection";
import FormField from "../../components/admin/forms/FormField";
import settingsService from "../../services/settings.service.js";
import { getApiErrorMessage } from "../../api/axios";

const EMPTY_FORM = Object.freeze({
  site_name: "",
  support_email: "",
  hotline: "",
  address: "",
});

function formatUpdatedAt(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleString("vi-VN");
}

function Settings() {
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);

  useEffect(() => {
    let cancelled = false;

    settingsService
      .getSettings()
      .then((data) => {
        if (cancelled || !data) return;
        setForm({
          site_name: data.site_name || "",
          support_email: data.support_email || "",
          hotline: data.hotline || "",
          address: data.address || "",
        });
        setUpdatedAt(data.updated_at || null);
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(getApiErrorMessage(error, "Không tải được cài đặt hệ thống"));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.site_name.trim()) {
      toast.error("Tên hệ thống không được để trống");
      return;
    }

    setSaving(true);
    try {
      const data = await settingsService.updateSettings({
        site_name: form.site_name.trim(),
        support_email: form.support_email.trim(),
        hotline: form.hotline.trim(),
        address: form.address.trim(),
      });
      if (data) {
        setForm({
          site_name: data.site_name || "",
          support_email: data.support_email || "",
          hotline: data.hotline || "",
          address: data.address || "",
        });
        setUpdatedAt(data.updated_at || null);
      }
      toast.success("Đã lưu cài đặt hệ thống");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không lưu được cài đặt hệ thống"));
    } finally {
      setSaving(false);
    }
  };

  const updatedLabel = formatUpdatedAt(updatedAt);

  return (
    <AdminLayout title="Cài đặt">
      <FormPage
        eyebrow="Hệ thống"
        title="Cài đặt hệ thống"
        description="Thông tin chung hiển thị trên các trang công khai của MediUTE."
        backTo="/admin"
        backLabel="Về tổng quan"
      >
        <form className="af-form" onSubmit={handleSubmit}>
          <FormSection
            title="Thông tin chung"
            description="Các giá trị mặc định của hệ thống."
          >
            <FormField id="siteName" label="Tên hệ thống">
              <input
                id="siteName"
                className="af-input"
                type="text"
                value={form.site_name}
                onChange={(event) => updateField("site_name", event.target.value)}
                placeholder="MediUTE"
                maxLength={150}
                disabled={loading || saving}
                required
              />
            </FormField>

            <FormField id="supportEmail" label="Email hỗ trợ">
              <input
                id="supportEmail"
                className="af-input"
                type="email"
                value={form.support_email}
                onChange={(event) => updateField("support_email", event.target.value)}
                placeholder="support@mediute.vn"
                maxLength={150}
                disabled={loading || saving}
              />
            </FormField>

            <FormField id="hotline" label="Hotline">
              <input
                id="hotline"
                className="af-input"
                type="text"
                value={form.hotline}
                onChange={(event) => updateField("hotline", event.target.value)}
                placeholder="1900 1234"
                maxLength={50}
                disabled={loading || saving}
              />
            </FormField>

            <FormField id="address" label="Địa chỉ" className="af-col-span-2">
              <textarea
                id="address"
                className="af-textarea"
                value={form.address}
                onChange={(event) => updateField("address", event.target.value)}
                placeholder="TP. Hồ Chí Minh, Việt Nam"
                maxLength={500}
                rows={3}
                disabled={loading || saving}
              />
            </FormField>
          </FormSection>

          <p className="af-hint">
            {loading
              ? "Đang tải cài đặt hệ thống..."
              : updatedLabel
                ? `Cập nhật lần cuối: ${updatedLabel}`
                : "Thông tin này được dùng cho phần liên hệ ở chân các trang công khai."}
          </p>

          <div className="af-actions">
            <div className="af-actions-left" />
            <div className="af-actions-right">
              <button
                type="submit"
                className="af-btn af-btn--primary"
                disabled={loading || saving}
              >
                {saving ? "Đang lưu..." : "Lưu cài đặt"}
              </button>
            </div>
          </div>
        </form>
      </FormPage>
    </AdminLayout>
  );
}

export default Settings;
