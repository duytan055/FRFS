import { useEffect, useState } from "react";
import { clearToken, getToken, setUnauthorizedHandler } from "./api";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Moderation from "./pages/Moderation";
import Posts from "./pages/Posts";
import Users from "./pages/Users";

type Tab = "dashboard" | "moderation" | "posts" | "users";

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "dashboard", label: "Tổng quan", icon: "📊" },
  { id: "moderation", label: "Kiểm duyệt", icon: "🛡️" },
  { id: "posts", label: "Bài đăng & đánh giá", icon: "🍜" },
  { id: "users", label: "Người dùng", icon: "👥" },
];

export default function App() {
  const [loggedIn, setLoggedIn] = useState(() => Boolean(getToken()));
  const [adminEmail, setAdminEmail] = useState(
    () => localStorage.getItem("frfs_admin_email") || "",
  );
  const [tab, setTab] = useState<Tab>("dashboard");

  const logout = () => {
    clearToken();
    localStorage.removeItem("frfs_admin_email");
    setLoggedIn(false);
  };

  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, []);

  if (!loggedIn) {
    return (
      <Login
        onSuccess={(email) => {
          localStorage.setItem("frfs_admin_email", email);
          setAdminEmail(email);
          setLoggedIn(true);
        }}
      />
    );
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          FRFS <span>Admin</span>
        </div>
        <nav>
          {TABS.map((t) => (
            <button
              key={t.id}
              className={`nav-item ${tab === t.id ? "active" : ""}`}
              onClick={() => setTab(t.id)}
            >
              <span>{t.icon}</span> {t.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="muted small">{adminEmail}</div>
          <button className="btn btn-ghost" onClick={logout}>
            Đăng xuất
          </button>
        </div>
      </aside>
      <main className="content">
        {tab === "dashboard" && <Dashboard onGoTo={setTab} />}
        {tab === "moderation" && <Moderation />}
        {tab === "posts" && <Posts />}
        {tab === "users" && <Users />}
      </main>
    </div>
  );
}
