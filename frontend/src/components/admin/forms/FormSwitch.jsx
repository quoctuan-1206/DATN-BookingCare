function FormSwitch({ id, label, description, checked, onChange, disabled }) {
  return (
    <div className="af-field">
      {label && (
        <span className="af-label" id={id ? `${id}-label` : undefined}>
          {label}
        </span>
      )}
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id ? `${id}-label` : undefined}
        className={`af-switch${checked ? " is-active" : ""}`}
        onClick={() => onChange(!checked)}
        disabled={disabled}
      >
        <span className="af-switch-track" aria-hidden="true">
          <span className="af-switch-thumb" />
        </span>
        <span>{checked ? "Đang hoạt động" : "Tạm ngừng"}</span>
      </button>
      {description && <p className="af-hint">{description}</p>}
    </div>
  );
}

export default FormSwitch;
