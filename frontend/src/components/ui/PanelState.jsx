import { CircleAlert, Inbox } from "lucide-react";

function PanelState({
  variant = "empty",
  icon,
  title,
  description,
  onRetry,
  retryLabel = "Thử lại",
  action,
  className = "",
}) {
  if (variant === "loading") {
    return (
      <p
        className={`portal-panel-state portal-panel-state--loading ${className}`.trim()}
        role="status"
      >
        {title || "Đang tải..."}
      </p>
    );
  }

  const isError = variant === "error";
  const Icon = icon || (isError ? CircleAlert : Inbox);

  return (
    <div
      className={`portal-panel-state portal-panel-state--${variant} ${className}`.trim()}
      role={isError ? "alert" : "status"}
    >
      <span className="portal-panel-state-icon" aria-hidden="true">
        <Icon size={18} strokeWidth={1.5} />
      </span>
      {title && <p className="portal-panel-state-title">{title}</p>}
      {description && (
        <p className="portal-panel-state-description">{description}</p>
      )}
      {isError && onRetry && (
        <button
          type="button"
          className="portal-panel-state-retry"
          onClick={onRetry}
        >
          {retryLabel}
        </button>
      )}
      {action}
    </div>
  );
}

export default PanelState;
