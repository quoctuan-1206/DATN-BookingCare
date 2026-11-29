import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

function PasswordInput({
    id,
    name,
    value,
    onChange,
    placeholder = "Nhập mật khẩu",
    required = true,
    autoComplete = "current-password",
}) {
    const [showPassword, setShowPassword] = useState(false);
    const inputId = id || `${name}-input`;

    return (
        <div className="password-input">
            <input
                id={inputId}
                type={showPassword ? "text" : "password"}
                name={name}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                required={required}
                autoComplete={autoComplete}
            />

            <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
        </div>
    );
}

export default PasswordInput;
