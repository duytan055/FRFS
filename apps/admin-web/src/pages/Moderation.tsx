import { useCallback, useEffect, useState } from "react";
import { api, FoodPost, formatDate, Paged, Review } from "../api";
import {
  ErrorBox,
  ModerationActions,
  Pager,
  Stars,
  StatusBadge,
  ZoomImage,
} from "../components";

// Hàng chờ duyệt: bài đăng mới và đánh giá có ảnh
export default function Moderation() {
  const [kind, setKind] = useState<"posts" | "reviews">("posts");
  return (
    <div className="moderation-page">
      <h2>Kiểm duyệt</h2>
      <div className="segmented">
        <button
          className={kind === "posts" ? "active" : ""}
          onClick={() => setKind("posts")}
        >
          Bài đăng chờ duyệt
        </button>
        <button
          className={kind === "reviews" ? "active" : ""}
          onClick={() => setKind("reviews")}
        >
          Đánh giá có ảnh chờ duyệt
        </button>
      </div>
      {kind === "posts" ? <PendingPosts /> : <PendingReviews />}
    </div>
  );
}

function PendingPosts() {
  const [data, setData] = useState<Paged<FoodPost> | null>(null);
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{
    name: string;
    photos: string[];
    index: number;
  } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!viewer) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setViewer(null);
      } else if (viewer.photos.length > 1 && event.key === "ArrowRight") {
        event.preventDefault();
        setViewer((current) =>
          current
            ? {
                ...current,
                index: (current.index + 1) % current.photos.length,
              }
            : current,
        );
      } else if (viewer.photos.length > 1 && event.key === "ArrowLeft") {
        event.preventDefault();
        setViewer((current) =>
          current
            ? {
                ...current,
                index:
                  (current.index - 1 + current.photos.length) %
                  current.photos.length,
              }
            : current,
        );
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewer]);

  const load = useCallback(() => {
    setError("");
    api<Paged<FoodPost>>(`/admin/posts?status=PENDING&page=${page}&pageSize=12`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [page]);

  useEffect(load, [load]);

  const decide = async (
    post: FoodPost,
    status: "APPROVED" | "REJECTED",
    note?: string,
  ) => {
    setBusyId(post.id);
    try {
      await api(`/admin/posts/${post.id}/moderation`, {
        method: "PATCH",
        body: { status, note },
      });
      load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <ErrorBox message={error} />
      {data && data.items.length === 0 && (
        <div className="empty">🎉 Không có bài đăng nào đang chờ duyệt.</div>
      )}
      <div className="mod-grid">
        {data?.items.map((post) => {
          const photos = Array.from(
            new Set([post.imageUrl, ...(post.imageUrls || [])].filter(Boolean)),
          );
          const coverPhoto = photos[0] || post.imageUrl;

          return (
            <div className="card mod-card" key={post.id}>
              <button
                className="mod-cover"
                aria-label={`Xem ${photos.length} ảnh của ${post.name}`}
                onClick={() =>
                  setViewer({ name: post.name, photos, index: 0 })
                }
              >
                <img
                  src={coverPhoto}
                  alt={post.name}
                  className="thumb"
                  loading="lazy"
                />
                <span className="mod-photo-count">📷 {photos.length} ảnh · Xem</span>
              </button>
              <div className="mod-body">
                <div className="row-between">
                  <b className="mod-title">{post.name}</b>
                  <StatusBadge status={post.moderationStatus} />
                </div>
                <div className="muted small">
                  {post.category} · {post.authorName || "Ẩn danh"} ·{" "}
                  {formatDate(post.createdAt)}
                </div>
                {post.caption && <p className="caption">{post.caption}</p>}
                <div className="muted small">📍 {post.address}</div>
                <ModerationActions
                  status={post.moderationStatus}
                  busy={busyId === post.id}
                  onDecide={(s, n) => decide(post, s, n)}
                />
              </div>
            </div>
          );
        })}
      </div>
      {viewer && (
        <div
          className="photo-viewer-backdrop"
          onClick={() => setViewer(null)}
        >
          <section
            className="photo-viewer"
            role="dialog"
            aria-modal="true"
            aria-label={`Ảnh bài đăng ${viewer.name}`}
            onClick={(event) => event.stopPropagation()}
          >
            <header className="photo-viewer-header">
              <strong className="photo-viewer-title">{viewer.name}</strong>
              <span className="photo-viewer-count" aria-live="polite">
                Ảnh {viewer.index + 1} / {viewer.photos.length}
              </span>
              <button
                className="photo-viewer-close"
                aria-label="Đóng bộ ảnh"
                onClick={() => setViewer(null)}
              >
                ×
              </button>
            </header>
            <div className="photo-viewer-stage">
              {viewer.photos.length > 1 && (
                <button
                  className="photo-viewer-nav"
                  aria-label="Ảnh trước"
                  onClick={() =>
                    setViewer((current) =>
                      current
                        ? {
                            ...current,
                            index:
                              (current.index - 1 + current.photos.length) %
                              current.photos.length,
                          }
                        : current,
                    )
                  }
                >
                  ‹
                </button>
              )}
              <img
                src={viewer.photos[viewer.index]}
                alt={`${viewer.name} - ảnh ${viewer.index + 1}`}
              />
              {viewer.photos.length > 1 && (
                <button
                  className="photo-viewer-nav"
                  aria-label="Ảnh tiếp theo"
                  onClick={() =>
                    setViewer((current) =>
                      current
                        ? {
                            ...current,
                            index: (current.index + 1) % current.photos.length,
                          }
                        : current,
                    )
                  }
                >
                  ›
                </button>
              )}
            </div>
          </section>
        </div>
      )}
      {data && (
        <Pager
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          onChange={setPage}
        />
      )}
    </>
  );
}

function PendingReviews() {
  const [data, setData] = useState<Paged<Review> | null>(null);
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    api<Paged<Review>>(`/admin/reviews?status=PENDING&page=${page}&pageSize=12`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [page]);

  useEffect(load, [load]);

  const decide = async (
    review: Review,
    status: "APPROVED" | "REJECTED",
    note?: string,
  ) => {
    setBusyId(review.id);
    try {
      await api(`/admin/reviews/${review.id}/moderation`, {
        method: "PATCH",
        body: { status, note },
      });
      load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <ErrorBox message={error} />
      {data && data.items.length === 0 && (
        <div className="empty">🎉 Không có đánh giá nào đang chờ duyệt.</div>
      )}
      <div className="mod-grid">
        {data?.items.map((review) => (
          <div className="card mod-card" key={review.id}>
            {review.imageUrl && (
              <ZoomImage src={review.imageUrl} alt="Ảnh đánh giá" />
            )}
            <div className="mod-body">
              <div className="row-between">
                <b className="mod-title">{review.authorName || "Người dùng"}</b>
                <StatusBadge status={review.moderationStatus} />
              </div>
              <div className="muted small">
                Trên món <b>{review.post?.name}</b> ·{" "}
                {formatDate(review.createdAt)}
                {review.parentId ? " · (trả lời)" : ""}
              </div>
              <Stars value={review.rating} />
              {review.comment && <p className="caption">{review.comment}</p>}
              <ModerationActions
                status={review.moderationStatus}
                busy={busyId === review.id}
                onDecide={(s, n) => decide(review, s, n)}
              />
            </div>
          </div>
        ))}
      </div>
      {data && (
        <Pager
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          onChange={setPage}
        />
      )}
    </>
  );
}
