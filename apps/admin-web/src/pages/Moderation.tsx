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
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [error, setError] = useState("");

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
          const additionalPhotos = photos.filter((photo) => photo !== coverPhoto);
          const expanded = expandedPostId === post.id;

          return (
            <div className="card mod-card" key={post.id}>
              <ZoomImage src={coverPhoto} alt={post.name} />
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
                {additionalPhotos.length > 0 && (
                  <>
                    <button
                      className="btn btn-ghost mod-gallery-toggle"
                      aria-expanded={expanded}
                      onClick={() => setExpandedPostId(expanded ? null : post.id)}
                    >
                      {expanded
                        ? "Ẩn ảnh bổ sung"
                        : `Xem thêm ${additionalPhotos.length} ảnh`}
                    </button>
                    {expanded && (
                      <div className="post-photo-gallery">
                        {additionalPhotos.map((imageUrl, index) => (
                          <ZoomImage
                            key={`${imageUrl}-${index + 1}`}
                            src={imageUrl}
                            alt={`${post.name} - ảnh ${index + 2}`}
                          />
                        ))}
                      </div>
                    )}
                  </>
                )}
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
