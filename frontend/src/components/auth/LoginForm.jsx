import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import PasswordInput from "./PasswordInput";
import SocialLogin from "./SocialLogin";
import { useAuth } from "../../context/auth-context";

function LoginForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, getApiErrorMessage } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    remember: false,
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const result = await login(formData.email, formData.password);
      toast.success("Đăng nhập thành công");
      const requestedPath = location.state?.from;
      const safePath = typeof requestedPath === "string" && requestedPath.startsWith("/")
        ? requestedPath
        : result.redirectTo;
      navigate(safePath, { state: location.state?.booking || undefined });
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Đăng nhập thất bại"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <div className="form-group">
        <label htmlFor="login-email">Email</label>
        <input
          id="login-email"
          type="email"
          name="email"
          placeholder="Nhập email"
          value={formData.email}
          onChange={handleChange}
          autoComplete="email"
          required
        />
      </div>

      <div className="form-group">
        <label htmlFor="login-password">Mật khẩu</label>
        <PasswordInput
          id="login-password"
          name="password"
          value={formData.password}
          onChange={handleChange}
          placeholder="Nhập mật khẩu"
          autoComplete="current-password"
        />
      </div>

      <div className="auth-options">
        <label className="remember-me">
          <input
            type="checkbox"
            name="remember"
            checked={formData.remember}
            onChange={handleChange}
          />
          Ghi nhớ đăng nhập
        </label>

        <Link to="/forgot-password" className="forgot-password">
          Quên mật khẩu?
        </Link>
      </div>

      <button
        type="submit"
        className="btn btn-primary auth-btn"
        disabled={loading}
      >
        {loading ? "Đang đăng nhập..." : "Đăng nhập"}
      </button>

      <div className="auth-divider">
        <span>Hoặc</span>
      </div>

      <SocialLogin />

      <div className="auth-footer">
        Chưa có tài khoản?
        <Link to="/register">Đăng ký ngay</Link>
      </div>
    </form>
  );
}

export default LoginForm;
