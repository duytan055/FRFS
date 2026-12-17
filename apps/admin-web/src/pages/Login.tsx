import { FormEvent, useState } from "react";
import { api, setToken } from "../api";

interface LoginResult {
  requires2FA?: boolean;
  requiresVerification?: boolean;
  accessToken?: string;
  user?: { role?: string; email?: string };
  message?: string;
}

export default function Login({
  onSuccess,
}: {
  onSuccess: (email: string) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [needOtp, setNeedOtp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const finish = (result: LoginResult) => {
    if (!result.accessToken) {
      setError(result.message || "Đăng nhập không thành công");
      return;
    }
    if (result.user?.role !== "ADMIN") {
      setError("Tài khoản này không có quyền quản trị.");
      return;
    }
    setToken(result.accessToken);
    onSuccess(result.user?.email || email);
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await api<LoginResult>("/auth/login", {
        method: "POST",
        body: { email: email.trim(), password },
        auth: false,
      });
      if (result.requires2FA) {
        setNeedOtp(true);
        return;
      }
      if (result.requiresVerification) {
        setError("Tài khoản chưa xác thực email. Hãy xác thực trên app trước.");
        return;
      }
      finish(result);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await api<LoginResult>("/auth/verify-otp", {
        method: "POST",
        body: { email: email.trim(), code: otp.trim(), purpose: "2FA" },
        auth: false,
      });
      finish(result);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <form className="card login-card" onSubmit={needOtp ? handleOtp : handleLogin}>
        <h1>
          FRFS <span className="accent">Admin</span>
        </h1>
        <p className="muted">Đăng nhập bằng tài khoản quản trị</p>

        {!needOtp ? (
          <>
            <label>
              Email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
            </label>
            <label>
              Mật khẩu
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
          </>
        ) : (
          <label>
            Mã OTP đã gửi về {email}
            <input
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              required
              autoFocus
            />
          </label>
        )}

        {error && <div className="error">{error}</div>}

        <button className="btn btn-primary" disabled={loading}>
          {loading ? "Đang xử lý..." : needOtp ? "Xác nhận" : "Đăng nhập"}
        </button>
      </form>
    </div>
  );
}
