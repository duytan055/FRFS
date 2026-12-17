import { useEffect, useState } from "react";
import { ModerationStatus, STATUS_LABEL } from "./api";

export function StatusBadge({ status }: { status: ModerationStatus }) {
  return (
    <span className={`badge badge-${status.toLowerCase()}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Stars({ value }: { value: number | null }) {
  if (!value) return null;
  return <span className="stars">{"★".repeat(value)}</span>;
}

export function Pager({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="pager">
      <button
        className="btn btn-ghost"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        ‹ Trước
      </button>
      <span className="muted">
        Trang {page} / {pages} · {total} mục
      </span>
      <button
        className="btn btn-ghost"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
      >
        Sau ›
      </button>
    </div>
  );
}

// Ảnh phóng to khi bấm vào
export function ZoomImage({ src, alt }: { src: string; alt: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <img
        src={src}
        alt={alt}
        className="thumb"
        onClick={() => setOpen(true)}
        loading="lazy"
      />
      {open && (
        <div className="lightbox" onClick={() => setOpen(false)}>
          <img src={src} alt={alt} />
        </div>
      )}
    </>
  );
}

// Nút Duyệt / Từ chối (từ chối thì hỏi lý do)
export function ModerationActions({
  status,
  busy,
  onDecide,
}: {
  status: ModerationStatus;
  busy: boolean;
  onDecide: (status: "APPROVED" | "REJECTED", note?: string) => void;
}) {
  return (
    <div className="actions">
      {status !== "APPROVED" && (
        <button
          className="btn btn-primary"
          disabled={busy}
          onClick={() => onDecide("APPROVED")}
        >
          ✓ Duyệt
        </button>
      )}
      {status !== "REJECTED" && (
        <button
          className="btn btn-danger-outline"
          disabled={busy}
          onClick={() => {
            const note = window.prompt(
              "Lý do từ chối (người đăng sẽ thấy lý do này):",
              "Ảnh không phù hợp",
            );
            if (note === null) return;
            onDecide("REJECTED", note);
          }}
        >
          ✕ Từ chối
        </button>
      )}
    </div>
  );
}

export function ErrorBox({ message }: { message: string }) {
  if (!message) return null;
  return <div className="error">{message}</div>;
}
