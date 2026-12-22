import { FormEvent, useCallback, useEffect, useState } from "react";
import { AdminUser, api, formatDate, Paged } from "../api";
import { ErrorBox, Pager } from "../components";

export default function Users() {
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"" | "ACTIVE" | "LOCKED">("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<AdminUser> | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    const params = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    api<Paged<AdminUser>>(`/admin/users?${params}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [page, q, status]);

  useEffect(load, [load]);

  useEffect(() => {
    const intervalId = window.setInterval(load, 5000);
    return () => window.clearInterval(intervalId);
  }, [load]);

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setQ(qInput.trim());
  };

  const toggleLock = async (user: AdminUser) => {
    const next = user.status === "LOCKED" ? "ACTIVE" : "LOCKED";
    const verb = next === "LOCKED" ? "Khoá" : "Mở khoá";
    if (!window.confirm(`${verb} tài khoản ${user.email}?`)) return;
    setBusyId(user.id);
    try {
      await api(`/admin/users/${user.id}/status`, {
        method: "PATCH",
        body: { status: next },
      });
      load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <h2>Người dùng</h2>
      <form className="toolbar" onSubmit={onSearch}>
        <input
          placeholder="Tìm theo email hoặc họ tên..."
          value={qInput}
          onChange={(e) => setQInput(e.target.value)}
        />
        <select
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value as "" | "ACTIVE" | "LOCKED");
          }}
        >
          <option value="">Tất cả</option>
          <option value="ACTIVE">Đang hoạt động</option>
          <option value="LOCKED">Bị khoá</option>
        </select>
        <button className="btn btn-primary">Tìm</button>
      </form>
      <ErrorBox message={error} />

      <div className="card table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Người dùng</th>
              <th>Đăng nhập bằng</th>
              <th>Ngày tạo</th>
              <th>Trạng thái</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((user) => (
              <tr key={user.id}>
                <td>
                  <div className="user-cell">
                    {user.profile?.avatarUrl ? (
                      <img className="avatar" src={user.profile.avatarUrl} alt="" />
                    ) : (
                      <div className="avatar avatar-empty">
                        {(user.profile?.fullName || user.email)[0]?.toUpperCase()}
                      </div>
                    )}
                    <div>
                      <b>{user.profile?.fullName || "(chưa có tên)"}</b>
                      <div className="muted small">{user.email}</div>
                    </div>
                  </div>
                </td>
                <td>
                  {user.socialAccounts.length
                    ? user.socialAccounts.map((s) => s.provider).join(", ")
                    : "Email"}
                  {!user.isVerified && (
                    <div className="muted small">Chưa xác thực</div>
                  )}
                </td>
                <td className="nowrap">{formatDate(user.createdAt)}</td>
                <td>
                  <span
                    className={`badge ${user.status === "LOCKED" ? "badge-rejected" : "badge-approved"}`}
                  >
                    {user.status === "LOCKED" ? "Bị khoá" : "Hoạt động"}
                  </span>
                </td>
                <td>
                  <div className="actions">
                    <button
                      className={`btn ${user.status === "LOCKED" ? "btn-primary" : "btn-danger-outline"}`}
                      disabled={busyId === user.id}
                      onClick={() => toggleLock(user)}
                    >
                      {user.status === "LOCKED" ? "Mở khoá" : "Khoá"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {data && data.items.length === 0 && (
              <tr>
                <td colSpan={5} className="empty">
                  Không tìm thấy người dùng.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {data && (
        <Pager
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          onChange={setPage}
        />
      )}
    </div>
  );
}
