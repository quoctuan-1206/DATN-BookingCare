import { useEffect, useRef, useState } from "react";
import { Save, X } from "lucide-react";
import ImageUploadField from "../admin/ImageUploadField";
import FormField from "../admin/forms/FormField";
import FormSection from "../admin/forms/FormSection";
import FormErrorSummary from "../admin/forms/FormErrorSummary";
import FormSwitch from "../admin/forms/FormSwitch";
import {
  focusErrorSummary,
  isBlank,
} from "../admin/forms/form-utils";
import {
  getBookingModeAfterServiceTypeChange,
  getDefaultBookingMode,
} from "../../utils/clinical-catalog";
import {
  CLINICAL_BOOKING_MODES,
  CLINICAL_TYPES,
} from "./clinical.constants";

function ClinicalServiceFormModal({
  service,
  submitting = false,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState({
    service_type: service?.service_type || "XRAY",
    booking_mode:
      service?.booking_mode ||
      getDefaultBookingMode(service?.service_type || "XRAY"),
    name: service?.name || "",
    image: service?.image || "",
    description: service?.description || "",
    preparation_instructions: service?.preparation_instructions || "",
    estimated_duration_minutes: service?.estimated_duration_minutes || 15,
    price: service?.price || "",
    is_active: service?.is_active ?? true,
  });
  const [bookingModeTouched, setBookingModeTouched] = useState(false);
  const [errors, setErrors] = useState({});
  const modalRef = useRef(null);

  useEffect(() => {
    const modal = modalRef.current;
    const previousFocus = document.activeElement;
    const getFocusable = () =>
      modal
        ? [
            ...modal.querySelectorAll(
              'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]',
            ),
          ].filter((element) => element.getClientRects().length > 0)
        : [];

    const firstInput = modal?.querySelector(
      ".af-modal-body input, .af-modal-body select, .af-modal-body textarea",
    );
    (firstInput || getFocusable()[0])?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }

      if (event.key !== "Tab") return;

      const items = getFocusable();
      if (items.length === 0) return;

      const first = items[0];
      const last = items[items.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, [onClose]);

  const update = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const changeServiceType = (value) => {
    setForm((current) => ({
      ...current,
      service_type: value,
      booking_mode: getBookingModeAfterServiceTypeChange({
        serviceType: value,
        currentBookingMode: current.booking_mode,
        isEditing: Boolean(service),
        bookingModeTouched,
      }),
    }));
  };

  const changeBookingMode = (value) => {
    setBookingModeTouched(true);
    update("booking_mode", value);
  };

  const validate = () => {
    const nextErrors = {};

    if (isBlank(form.name)) {
      nextErrors.name = "Vui lòng nhập tên dịch vụ.";
    }

    const duration = Number(form.estimated_duration_minutes);
    if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
      nextErrors.estimated_duration_minutes =
        "Thời gian dự kiến phải từ 1 đến 1440 phút.";
    }

    const price = Number(form.price);
    if (form.price === "" || Number.isNaN(price) || price < 0) {
      nextErrors.price = "Vui lòng nhập giá dịch vụ hợp lệ.";
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      focusErrorSummary();
      return false;
    }

    return true;
  };

  const submit = (event) => {
    event.preventDefault();
    if (submitting || !validate()) return;

    onSubmit({
      ...form,
      name: form.name.trim(),
      image: form.image || null,
      description: form.description.trim() || null,
      preparation_instructions: form.preparation_instructions.trim() || null,
      estimated_duration_minutes: Number(form.estimated_duration_minutes),
      price: Number(form.price),
    });
  };

  return (
    <div className="af-modal-backdrop" role="presentation">
      <section
        ref={modalRef}
        className="af-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="clinical-service-form-title"
      >
        <header className="af-modal-head">
          <div>
            <span className="af-eyebrow">Danh mục cận lâm sàng</span>
            <h2 id="clinical-service-form-title">
              {service ? "Cập nhật dịch vụ" : "Thêm dịch vụ mới"}
            </h2>
          </div>
          <button
            type="button"
            className="af-modal-close"
            onClick={onClose}
            aria-label="Đóng"
            disabled={submitting}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <form className="af-modal-form" onSubmit={submit} noValidate>
          <div className="af-modal-body">
            <FormErrorSummary errors={errors} />

            <FormSection
              title="Phân loại dịch vụ"
              description="Loại dịch vụ và hình thức đặt lịch."
            >
              <FormField id="service_type" label="Loại dịch vụ" required>
                <select
                  className="af-select"
                  value={form.service_type}
                  onChange={(event) => changeServiceType(event.target.value)}
                >
                  {CLINICAL_TYPES.filter((item) => item.value !== "ALL").map(
                    (item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ),
                  )}
                </select>
              </FormField>

              <FormField
                id="estimated_duration_minutes"
                label="Thời gian dự kiến (phút)"
                required
                error={errors.estimated_duration_minutes}
              >
                <input
                  className="af-input"
                  type="number"
                  min={1}
                  max={1440}
                  value={form.estimated_duration_minutes}
                  onChange={(event) =>
                    update("estimated_duration_minutes", event.target.value)
                  }
                />
              </FormField>

              <FormField
                id="booking_mode"
                label="Hình thức đặt dịch vụ"
                className="af-col-span-2"
                hint={
                  CLINICAL_BOOKING_MODES.find(
                    (item) => item.value === form.booking_mode,
                  )?.description
                }
              >
                <select
                  className="af-select"
                  value={form.booking_mode}
                  onChange={(event) => changeBookingMode(event.target.value)}
                >
                  {CLINICAL_BOOKING_MODES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </FormField>
            </FormSection>

            <FormSection
              title="Thông tin dịch vụ"
              description="Tên, hình ảnh và hướng dẫn dành cho bệnh nhân."
            >
              <FormField
                id="name"
                label="Tên dịch vụ"
                required
                error={errors.name}
                className="af-col-span-2"
              >
                <input
                  className="af-input"
                  value={form.name}
                  onChange={(event) => update("name", event.target.value)}
                  placeholder="Ví dụ: X-quang ngực thẳng"
                  maxLength={255}
                />
              </FormField>

              <div className="af-col-span-2">
                <ImageUploadField
                  label="Ảnh mô tả dịch vụ"
                  inputId="clinical-service-image"
                  aspect={16 / 9}
                  value={form.image}
                  onChange={(url) => update("image", url)}
                />
              </div>

              <FormField
                id="description"
                label="Mô tả"
                className="af-col-span-2"
              >
                <textarea
                  className="af-textarea"
                  rows={3}
                  value={form.description}
                  onChange={(event) =>
                    update("description", event.target.value)
                  }
                  placeholder="Mô tả ngắn về dịch vụ..."
                />
              </FormField>

              <FormField
                id="preparation_instructions"
                label="Hướng dẫn chuẩn bị"
                className="af-col-span-2"
              >
                <textarea
                  className="af-textarea"
                  rows={3}
                  value={form.preparation_instructions}
                  onChange={(event) =>
                    update("preparation_instructions", event.target.value)
                  }
                  placeholder="Các lưu ý dành cho bệnh nhân..."
                />
              </FormField>
            </FormSection>

            <FormSection
              title="Giá & trạng thái"
              description="Giá niêm yết và khả năng nhận đặt dịch vụ."
            >
              <FormField id="price" label="Giá dịch vụ" required error={errors.price}>
                <div className="af-input-affix">
                  <input
                    id="price"
                    className="af-input"
                    type="number"
                    min={0}
                    step={1000}
                    value={form.price}
                    onChange={(event) => update("price", event.target.value)}
                    required
                    aria-required="true"
                  />
                  <span>đ</span>
                </div>
              </FormField>

              <FormSwitch
                id="clinical-service-active"
                label="Trạng thái hoạt động"
                checked={form.is_active}
                onChange={(checked) => update("is_active", checked)}
                description="Dịch vụ tạm ngừng sẽ không nhận đặt lịch mới."
              />
            </FormSection>
          </div>

          <footer className="af-modal-foot">
            <button
              type="button"
              className="af-btn af-btn--ghost"
              onClick={onClose}
              disabled={submitting}
            >
              Hủy
            </button>
            <button
              type="submit"
              className="af-btn af-btn--primary"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <span className="af-spinner" aria-hidden="true" />
                  Đang lưu...
                </>
              ) : (
                <>
                  <Save size={17} aria-hidden="true" />
                  Lưu dịch vụ
                </>
              )}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

export default ClinicalServiceFormModal;
