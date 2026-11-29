import { Link } from "react-router-dom";

function FormActions({
  cancelTo,
  cancelLabel = "Hủy",
  onCancel,
  submitLabel = "Lưu",
  loading = false,
  loadingLabel = "Đang lưu...",
  disabled = false,
  extra,
}) {
  return (
    <div className="af-actions">
      <div className="af-actions-left">{extra}</div>

      <div className="af-actions-right">
        {onCancel ? (
          <button
            type="button"
            className="af-btn af-btn--ghost"
            onClick={onCancel}
            disabled={loading}
          >
            {cancelLabel}
          </button>
        ) : cancelTo ? (
          <Link to={cancelTo} className="af-btn af-btn--ghost">
            {cancelLabel}
          </Link>
        ) : null}

        <button
          type="submit"
          className="af-btn af-btn--primary"
          disabled={loading || disabled}
        >
          {loading && <span className="af-spinner" aria-hidden="true" />}
          {loading ? loadingLabel : submitLabel}
        </button>
      </div>
    </div>
  );
}

export default FormActions;
