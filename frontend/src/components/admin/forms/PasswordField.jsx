import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

function PasswordField({
  id,
  name,
  value,
  onChange,
  placeholder = "Nhập mật khẩu",
  required = false,
  autoComplete = "new-password",
  disabled = false,
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="af-password">
      <input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        className="af-input"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        autoComplete={autoComplete}
        disabled={disabled}
      />
      <button
        type="button"
        className="af-password-toggle"
        aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
        onClick={() => setVisible((current) => !current)}
        disabled={disabled}
      >
        {visible ? (
          <EyeOff size={17} aria-hidden="true" />
        ) : (
          <Eye size={17} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

export default PasswordField;
