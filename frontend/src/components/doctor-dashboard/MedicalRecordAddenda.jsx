import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import medicalRecordService from "../../services/medical-record.service";
import { getApiErrorMessage } from "../../api/axios";
import "../../styles/medical-record.css";

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN");
}

export default function MedicalRecordAddenda({
  medicalRecordId,
  addenda = [],
  onAdded,
}) {
  const [history, setHistory] = useState(addenda);
  const [content, setContent] = useState("");
  const [reason, setReason] = useState("");
  const [referenceId, setReferenceId] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    medicalRecordService
      .getAddenda(medicalRecordId)
      .then((items) => {
        if (!cancelled) setHistory(items);
      })
      .catch(() => {
        // Danh sách ban đầu từ bệnh án vẫn dùng được nếu request lỗi.
      });

    return () => {
      cancelled = true;
    };
  }, [medicalRecordId]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmedContent = content.trim();
    const trimmedReason = reason.trim();

    if (!trimmedContent) {
      toast.error("Vui lòng nhập nội dung bổ sung");
      return;
    }
    if (!trimmedReason) {
      toast.error("Vui lòng nhập lý do bổ sung");
      return;
    }

    setSaving(true);
    try {
      const created = await medicalRecordService.createAddendum(
        medicalRecordId,
        {
          content: trimmedContent,
          reason: trimmedReason,
          references_addendum_id: referenceId ? Number(referenceId) : null,
        },
      );
      setHistory((current) => [...current, created]);
      setContent("");
      setReason("");
      setReferenceId("");
      toast.success("Đã bổ sung bệnh án");
      onAdded?.(created);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không bổ sung được bệnh án"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="medical-record-addenda" aria-labelledby="medical-record-addenda-title">
      <div className="medical-record-addenda__header">
        <div>
          <h4 id="medical-record-addenda-title">Lịch sử bổ sung bệnh án</h4>
          <p>Nội dung gốc đã xác nhận được giữ nguyên; các bổ sung chỉ được tạo mới.</p>
        </div>
      </div>

      {history.length === 0 ? (
        <p className="medical-record-addenda__empty">Chưa có bổ sung bệnh án.</p>
      ) : (
        <ol className="medical-record-addenda__list">
          {history.map((item) => (
            <li key={item.id} className="medical-record-addenda__item">
              <div className="medical-record-addenda__meta">
                <strong>{item.created_by_name || "Bác sĩ"}</strong>
                <span>{formatDateTime(item.created_at)}</span>
              </div>
              <p className="medical-record-addenda__reason">
                Lý do: {item.reason}
              </p>
              <p className="medical-record-addenda__content">{item.content}</p>
              {item.references_addendum_id ? (
                <p className="medical-record-addenda__reference">
                  Đính chính bổ sung #{item.references_addendum_id}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      )}

      <form className="medical-record-addenda__form" onSubmit={handleSubmit}>
        <div>
          <h5>Thêm bổ sung bệnh án</h5>
          <p>Chỉ bác sĩ phụ trách bệnh án được tạo bổ sung.</p>
        </div>

        <label htmlFor="medical-record-addendum-reason">
          <span>Lý do bổ sung *</span>
          <input
            id="medical-record-addendum-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={1000}
            placeholder="VD: Bổ sung kết quả xét nghiệm đã có sau khi xác nhận"
          />
        </label>

        {history.length > 0 ? (
          <label htmlFor="medical-record-addendum-reference">
            <span>Đính chính bổ sung trước (nếu có)</span>
            <select
              id="medical-record-addendum-reference"
              value={referenceId}
              onChange={(event) => setReferenceId(event.target.value)}
            >
              <option value="">Không tham chiếu</option>
              {history.map((item) => (
                <option key={item.id} value={item.id}>
                  #{item.id} · {item.reason}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <label htmlFor="medical-record-addendum-content">
          <span>Nội dung bổ sung *</span>
          <textarea
            id="medical-record-addendum-content"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            maxLength={5000}
            rows={4}
            placeholder="Nhập nội dung cần bổ sung, đính chính hoặc làm rõ"
          />
        </label>

        <div className="medical-record-addenda__actions">
          <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
            {saving ? "Đang lưu..." : "Thêm bổ sung"}
          </button>
        </div>
      </form>
    </section>
  );
}
