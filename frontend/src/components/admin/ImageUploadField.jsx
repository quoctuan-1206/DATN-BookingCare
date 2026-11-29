import { useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  Crop,
  RefreshCw,
  Trash2,
  UploadCloud,
} from "lucide-react";
import uploadService from "../../services/upload.service";
import { getApiErrorMessage } from "../../api/axios";
import { resolveMediaUrl } from "../../utils/media";
import ImageCropModal from "./ImageCropModal";

const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
];
const MAX_FILE_SIZE = 5 * 1024 * 1024;

function ImageUploadField({
  label = "Ảnh",
  value = "",
  onChange,
  inputId = "image-upload",
  aspect = 1.5,
  shape = "rect",
  allowRemove = true,
}) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [cropSrc, setCropSrc] = useState("");

  const openPicker = () => inputRef.current?.click();

  const processFile = (file) => {
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.error("Chỉ chấp nhận ảnh JPG, PNG, WEBP hoặc GIF");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      toast.error("Ảnh không được vượt quá 5MB");
      return;
    }

    setCropSrc(URL.createObjectURL(file));
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    processFile(file);
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    if (!uploading) setDragging(true);
  };

  const handleDragLeave = (event) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setDragging(false);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    if (uploading) return;
    processFile(event.dataTransfer.files?.[0]);
  };

  const closeCrop = () => {
    if (cropSrc.startsWith("blob:")) URL.revokeObjectURL(cropSrc);
    setCropSrc("");
  };

  const handleApply = async (blob) => {
    setUploading(true);
    try {
      const file = new File([blob], "image.jpg", { type: "image/jpeg" });
      const url = await uploadService.uploadImage(file);
      onChange?.(url);
      toast.success("Đã cập nhật ảnh");
      closeCrop();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không tải được ảnh"));
      throw error;
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="af-field af-upload-field">
      {label && (
        <label className="af-label" htmlFor={inputId}>
          {label}
        </label>
      )}

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPTED_TYPES.join(",")}
        onChange={handleFileChange}
        disabled={uploading}
        hidden
      />

      <div
        className={`af-upload${dragging ? " is-dragging" : ""}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {!value ? (
          <button
            type="button"
            className="af-upload-zone"
            onClick={openPicker}
            disabled={uploading}
            aria-describedby={`${inputId}-hint`}
          >
            <span className="af-upload-icon">
              <UploadCloud size={21} aria-hidden="true" />
            </span>
            <strong>Kéo thả ảnh hoặc chọn từ máy</strong>
            <span>JPG, PNG, WEBP, GIF · tối đa 5MB</span>
          </button>
        ) : (
          <div className="af-upload-preview">
            <div
              className={`af-upload-thumb af-upload-thumb--${shape}`}
              style={{ aspectRatio: String(aspect) }}
            >
              <img src={resolveMediaUrl(value)} alt="Xem trước ảnh" />
            </div>

            <div className="af-upload-actions">
              <button
                type="button"
                className="af-btn af-btn--ghost"
                onClick={openPicker}
                disabled={uploading}
              >
                <RefreshCw size={14} aria-hidden="true" />
                Đổi ảnh
              </button>
              <button
                type="button"
                className="af-btn af-btn--ghost"
                onClick={() => setCropSrc(resolveMediaUrl(value))}
                disabled={uploading}
              >
                <Crop size={14} aria-hidden="true" />
                Điều chỉnh
              </button>
              {allowRemove && (
                <button
                  type="button"
                  className="af-btn af-btn--danger"
                  onClick={() => onChange?.("")}
                  disabled={uploading}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  Xóa ảnh
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {uploading && (
        <span className="af-upload-uploading" aria-live="polite">
          <span className="af-spinner" aria-hidden="true" />
          Đang tải ảnh lên...
        </span>
      )}

      <p className="af-upload-note" id={`${inputId}-hint`}>
        Định dạng JPG, PNG, WEBP hoặc GIF. Dung lượng tối đa 5MB. Ảnh sẽ được
        cắt theo khung hiển thị.
      </p>

      {cropSrc ? (
        <ImageCropModal
          src={cropSrc}
          aspect={aspect}
          shape={shape}
          onCancel={closeCrop}
          onApply={handleApply}
        />
      ) : null}
    </div>
  );
}

export default ImageUploadField;
