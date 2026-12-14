import { useState } from "react";
import { Save } from "lucide-react";
import toast from "react-hot-toast";
import medicalRecordService from "../../services/medical-record.service";
import { getApiErrorMessage } from "../../api/axios";
import CollapseToggle from "./CollapseToggle";
import "../../styles/medical-record.css";

const emptyForm = {
  symptoms: "",
  blood_pressure: "",
  heart_rate: "",
  temperature: "",
  spo2: "",
  respiratory_rate: "",
  weight: "",
  height: "",
  clinical_examination: "",
  diagnosis: "",
  icd10_code: "",
  secondary_diagnosis: "",
  assessment: "",
  note: "",
};

const numericFields = new Set([
  "heart_rate",
  "temperature",
  "spo2",
  "respiratory_rate",
  "weight",
  "height",
]);

function normalizeField(value) {
  return value === "—" || value == null ? "" : String(value);
}

function getInitialForm(record) {
  return {
    ...emptyForm,
    symptoms: normalizeField(record?.symptoms),
    blood_pressure: normalizeField(record?.blood_pressure),
    heart_rate: normalizeField(record?.heart_rate),
    temperature: normalizeField(record?.temperature),
    spo2: normalizeField(record?.spo2),
    respiratory_rate: normalizeField(record?.respiratory_rate),
    weight: normalizeField(record?.weight ?? record?.patient_weight),
    height: normalizeField(record?.height ?? record?.patient_height),
    clinical_examination: normalizeField(record?.clinical_examination),
    diagnosis: normalizeField(record?.diagnosis),
    icd10_code: normalizeField(record?.icd10_code),
    secondary_diagnosis: normalizeField(record?.secondary_diagnosis),
    assessment: normalizeField(record?.assessment ?? record?.conclusion),
    note: normalizeField(record?.note),
  };
}

function SectionTitle({ number, children }) {
  return (
    <div className="medical-record-form-section__title">
      <span aria-hidden="true">{number}</span>
      <h5>{children}</h5>
    </div>
  );
}

function TextareaField({
  name,
  value,
  placeholder,
  maxLength,
  onChange,
  minRows = 5,
}) {
  return (
    <div className="medical-record-form-textarea">
      <textarea
        id={`medical-record-${name}`}
        name={name}
        rows={minRows}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={onChange}
      />
      {maxLength ? (
        <span className="medical-record-form-counter">
          {value.length}/{maxLength}
        </span>
      ) : null}
    </div>
  );
}

function ReadOnlyValue({ label, value, wide = false }) {
  return (
    <div className={wide ? "medical-record-readonly-value is-wide" : "medical-record-readonly-value"}>
      <span>{label}</span>
      <strong>{value || "—"}</strong>
    </div>
  );
}

export default function MedicalRecordForm({
  appointmentId,
  appointmentStatus = null,
  initialRecord = null,
  onSaved,
  readOnly = false,
}) {
  const hasRecord = Boolean(initialRecord?.id);
  const recordStatus = initialRecord?.status || "DRAFT";
  const isFinalized = recordStatus === "FINALIZED";
  const isReadOnly = readOnly || isFinalized;
  const requiresLateEntryReason =
    !hasRecord && appointmentStatus === "COMPLETED";
  const [saving, setSaving] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const [lateEntryReason, setLateEntryReason] = useState("");
  const [formData, setFormData] = useState(() => getInitialForm(initialRecord));

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
  };

  const handleCancel = () => {
    setFormData(getInitialForm(initialRecord));
    if (!hasRecord) setLateEntryReason("");
  };

  const buildPayload = () => {
    const payload = Object.entries(formData).reduce((result, [key, value]) => {
      const normalizedValue = String(value).trim();
      return {
        ...result,
        [key]: numericFields.has(key)
          ? normalizedValue === ""
            ? null
            : Number(normalizedValue)
          : normalizedValue || null,
      };
    }, {});

    // Giữ trường cũ để các màn hình đọc bệnh án hiện có tiếp tục hiển thị đánh giá.
    payload.conclusion = payload.assessment;
    return payload;
  };

  const saveRecord = async ({ silent = false } = {}) => {
    setSaving(true);
    try {
      const payload = buildPayload();
      let savedRecord;
      if (hasRecord) {
        savedRecord = await medicalRecordService.update(initialRecord.id, payload);
        if (!silent) toast.success("Đã cập nhật bệnh án");
      } else {
        savedRecord = await medicalRecordService.create({
          ...payload,
          appointment_id: Number(appointmentId),
          ...(requiresLateEntryReason
            ? { late_entry_reason: lateEntryReason.trim() }
            : {}),
        });
        if (!silent) {
          toast.success("Đã lưu ghi nhận ban đầu. Bổ sung chẩn đoán sau khi có kết quả cận lâm sàng.");
        }
      }
      return savedRecord;
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (requiresLateEntryReason && !lateEntryReason.trim()) {
      toast.error("Vui lòng nhập lý do ghi nhận bệnh án muộn");
      return;
    }

    try {
      const savedRecord = await saveRecord();
      onSaved?.(savedRecord);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không lưu được bệnh án"));
    }
  };

  const handleFinalize = async () => {
    if (!hasRecord) return;

    const ok = window.confirm(
      "Hệ thống sẽ lưu các thay đổi hiện tại, sau đó xác nhận bệnh án. Sau khi xác nhận, nội dung gốc không thể sửa trực tiếp; chỉ có thể tạo bổ sung bệnh án. Tiếp tục?",
    );
    if (!ok) return;

    setFinalizing(true);
    try {
      const savedRecord = await saveRecord({ silent: true });
      onSaved?.(savedRecord);
      const finalized = await medicalRecordService.finalize(initialRecord.id);
      toast.success("Đã xác nhận bệnh án");
      onSaved?.(finalized);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không xác nhận được bệnh án"));
    } finally {
      setFinalizing(false);
    }
  };

  const statusBadge = (
    <span
      className={`medical-record-status medical-record-status--${recordStatus.toLowerCase()}`}
    >
      {recordStatus === "FINALIZED" ? "Đã xác nhận" : "Đang soạn"}
    </span>
  );

  if (isReadOnly) {
    return (
      <section className="doctor-medical-record-view medical-record-component">
        <div className="medical-record-component__header">
          <div>
            <div className="medical-record-component__title-row">
              <h4>Hồ sơ bệnh án</h4>
              {statusBadge}
            </div>
            <p>Thông tin thăm khám và đánh giá lâm sàng</p>
            {isFinalized && initialRecord?.finalized_at ? (
              <p className="medical-record-component__finalized-meta">
                {initialRecord.finalized_by_name
                  ? `Đã xác nhận bởi ${initialRecord.finalized_by_name} lúc `
                  : "Đã xác nhận lúc "}
                {new Date(initialRecord.finalized_at).toLocaleString("vi-VN")}
              </p>
            ) : null}
          </div>
          <CollapseToggle
            expanded={expanded}
            label="hồ sơ bệnh án"
            onToggle={() => setExpanded((value) => !value)}
          />
        </div>

        <div className="medical-record-readonly-grid" hidden={!expanded}>
          <ReadOnlyValue label="Triệu chứng và diễn biến bệnh" value={formData.symptoms} wide />
          <ReadOnlyValue label="Khám lâm sàng" value={formData.clinical_examination} wide />
          <ReadOnlyValue label="Huyết áp" value={formData.blood_pressure && `${formData.blood_pressure} mmHg`} />
          <ReadOnlyValue label="Nhịp tim" value={formData.heart_rate && `${formData.heart_rate} lần/phút`} />
          <ReadOnlyValue label="Nhiệt độ" value={formData.temperature && `${formData.temperature} °C`} />
          <ReadOnlyValue label="SpO₂" value={formData.spo2 && `${formData.spo2}%`} />
          <ReadOnlyValue label="Nhịp thở" value={formData.respiratory_rate && `${formData.respiratory_rate} lần/phút`} />
          <ReadOnlyValue label="Cân nặng / Chiều cao" value={[formData.weight && `${formData.weight} kg`, formData.height && `${formData.height} cm`].filter(Boolean).join(" / ")} />
          <ReadOnlyValue label="Chẩn đoán chính" value={formData.diagnosis} />
          <ReadOnlyValue label="Mã ICD-10" value={formData.icd10_code} />
          <ReadOnlyValue label="Chẩn đoán kèm theo" value={formData.secondary_diagnosis} wide />
          <ReadOnlyValue label="Đánh giá tình trạng bệnh" value={formData.assessment} wide />
          <ReadOnlyValue label="Ghi chú" value={formData.note} wide />
          {initialRecord?.late_entry_reason ? (
            <ReadOnlyValue label="Lý do ghi nhận muộn" value={initialRecord.late_entry_reason} wide />
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <form className="doctor-medical-record-form medical-record-component" onSubmit={handleSubmit}>
      <div className="medical-record-component__header">
        <div>
          <div className="medical-record-component__title-row">
            <h4>Hồ sơ bệnh án</h4>
            {statusBadge}
          </div>
          <p>Thông tin thăm khám và đánh giá lâm sàng</p>
        </div>
        <CollapseToggle
          expanded={expanded}
          label="hồ sơ bệnh án"
          onToggle={() => setExpanded((value) => !value)}
        />
      </div>

      <div className="medical-record-component__content" hidden={!expanded}>
        <div className="medical-record-form-grid">
          <section className="medical-record-form-section">
            <SectionTitle number="01">Triệu chứng và diễn biến bệnh</SectionTitle>
            <TextareaField
              name="symptoms"
              value={formData.symptoms}
              maxLength={1000}
              placeholder="Nhập triệu chứng, diễn biến bệnh, thời gian xuất hiện, mức độ, tần suất, triệu chứng kèm theo..."
              onChange={handleChange}
            />
          </section>

          <section className="medical-record-form-section">
            <SectionTitle number="02">Dấu hiệu sinh tồn</SectionTitle>
            <div className="medical-record-vital-grid">
              {[
                ["blood_pressure", "Huyết áp (mmHg)", "VD: 120/80", "text"],
                ["heart_rate", "Nhịp tim (lần/phút)", "VD: 75", "number"],
                ["temperature", "Nhiệt độ (°C)", "VD: 36.8", "number"],
                ["spo2", "SpO₂ (%)", "VD: 98", "number"],
                ["respiratory_rate", "Nhịp thở (lần/phút)", "VD: 18", "number"],
                ["weight", "Cân nặng (kg)", "VD: 65", "number"],
                ["height", "Chiều cao (cm)", "VD: 170", "number"],
              ].map(([name, label, placeholder, type]) => (
                <label key={name} htmlFor={`medical-record-${name}`}>
                  <span>{label}</span>
                  <input
                    id={`medical-record-${name}`}
                    type={type}
                    step={name === "temperature" || name === "weight" ? "0.1" : "1"}
                    name={name}
                    value={formData[name]}
                    placeholder={placeholder}
                    onChange={handleChange}
                  />
                </label>
              ))}
            </div>
          </section>

          <section className="medical-record-form-section">
            <SectionTitle number="03">Khám lâm sàng</SectionTitle>
            <TextareaField
              name="clinical_examination"
              value={formData.clinical_examination}
              maxLength={1000}
              placeholder="Nhập kết quả khám lâm sàng..."
              onChange={handleChange}
            />
          </section>

          <section className="medical-record-form-section">
            <SectionTitle number="04">Chẩn đoán</SectionTitle>
            <div className="medical-record-diagnosis-grid">
              <label htmlFor="medical-record-diagnosis">
                <span>Chẩn đoán chính</span>
                <input
                  id="medical-record-diagnosis"
                  type="text"
                  name="diagnosis"
                  value={formData.diagnosis}
                  placeholder="VD: Viêm họng cấp"
                  onChange={handleChange}
                />
              </label>
              <p className="doctor-appointment-action-note">
                Có thể bổ sung chẩn đoán cuối cùng sau khi có kết quả cận lâm sàng; bắt buộc trước khi hoàn tất lượt khám.
              </p>
              <label htmlFor="medical-record-icd10">
                <span>Mã ICD-10</span>
                <input
                  id="medical-record-icd10"
                  type="text"
                  name="icd10_code"
                  value={formData.icd10_code}
                  placeholder="VD: J02.9"
                  onChange={handleChange}
                />
              </label>
            </div>
            <label className="medical-record-secondary-diagnosis" htmlFor="medical-record-secondary-diagnosis">
              <span>Chẩn đoán kèm theo</span>
              <textarea
                id="medical-record-secondary-diagnosis"
                name="secondary_diagnosis"
                rows={3}
                value={formData.secondary_diagnosis}
                placeholder="Nhập chẩn đoán kèm theo (nếu có)..."
                onChange={handleChange}
              />
            </label>
          </section>

          <section className="medical-record-form-section">
            <SectionTitle number="05">Đánh giá tình trạng bệnh</SectionTitle>
            <TextareaField
              name="assessment"
              value={formData.assessment}
              maxLength={1000}
              placeholder="Nhận định, đánh giá tình trạng bệnh, hướng điều trị..."
              onChange={handleChange}
            />
          </section>

          <section className="medical-record-form-section">
            <SectionTitle number="06">Ghi chú</SectionTitle>
            <TextareaField
              name="note"
              value={formData.note}
              maxLength={500}
              placeholder="Nhập ghi chú khác (nếu có)..."
              onChange={handleChange}
            />
          </section>

          {requiresLateEntryReason ? (
            <section
              className="medical-record-form-section"
              style={{ gridColumn: "1 / -1" }}
            >
              <SectionTitle number="07">Lý do ghi nhận muộn</SectionTitle>
              <p className="doctor-appointment-action-note">
                Lịch hẹn đã hoàn thành. Vui lòng ghi rõ lý do bệnh án được ghi nhận sau khi kết thúc lượt khám.
              </p>
              <div className="medical-record-form-textarea">
                <textarea
                  id="medical-record-late-entry-reason"
                  name="late_entry_reason"
                  rows={3}
                  maxLength={2000}
                  value={lateEntryReason}
                  placeholder="VD: Bổ sung hồ sơ giấy sau khi lịch hẹn đã hoàn thành"
                  onChange={(event) => setLateEntryReason(event.target.value)}
                />
                <span className="medical-record-form-counter">
                  {lateEntryReason.length}/2000
                </span>
              </div>
            </section>
          ) : null}
        </div>

        <div className="medical-record-form-actions">
          <button
            type="button"
            className="medical-record-form-cancel"
            disabled={saving || finalizing}
            onClick={handleCancel}
          >
            Hủy
          </button>
          {hasRecord ? (
            <button
              type="button"
              className="medical-record-form-finalize"
              disabled={saving || finalizing}
              onClick={handleFinalize}
            >
              {finalizing ? "Đang xác nhận..." : "Xác nhận bệnh án"}
            </button>
          ) : null}
          <button
            type="submit"
            className="medical-record-form-save"
            disabled={saving || finalizing}
          >
            <Save size={17} />
            {saving
              ? "Đang lưu..."
              : hasRecord
                ? "Cập nhật bệnh án"
                : "Lưu bệnh án"}
          </button>
        </div>
      </div>
    </form>
  );
}
