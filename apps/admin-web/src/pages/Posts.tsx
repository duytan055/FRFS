import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  api,
  FoodPost,
  formatDate,
  ModerationStatus,
  Paged,
  Review,
  STATUS_LABEL,
} from "../api";
import {
  ErrorBox,
  ModerationActions,
  Pager,
  Stars,
  StatusBadge,
  ZoomImage,
} from "../components";

// Danh sách bài đăng + xem đánh giá của từng bài
export default function Posts() {
  const [status, setStatus] = useState<ModerationStatus | "">("");
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<FoodPost> | null>(null);
  const [selected, setSelected] = useState<FoodPost | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    const params = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (status) params.set("status", status);
    if (q) params.set("q", q);
    api<Paged<FoodPost>>(`/admin/posts?${params}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [page, status, q]);

  useEffect(load, [load]);

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setQ(qInput.trim());
  };

  const deletePost = async (post: FoodPost) => {
    if (
      !window.confirm(
        `Xoá vĩnh viễn bài "${post.name}" cùng ảnh và toàn bộ đánh giá? Không thể hoàn tác.`,
      )
    )
      return;
    try {
      await api(`/admin/posts/${post.id}`, { method: "DELETE" });
      if (selected?.id === post.id) setSelected(null);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const moderate = async (
    post: FoodPost,
    s: "APPROVED" | "REJECTED",
    note?: string,
  ) => {
    try {
      await api(`/admin/posts/${post.id}/moderation`, {
        method: "PATCH",
        body: { status: s, note },
      });
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (selected) {
    return (
      <PostReviews
        post={selected}
        onBack={() => {
          setSelected(null);
          load();
        }}
      />
    );
  }

  return (
    <div>
      <h2>Bài đăng & đánh giá</h2>
      <form className="toolbar" onSubmit={onSearch}>
        <input
          placeholder="Tìm theo tên món, địa chỉ, người đăng..."
          value={qInput}
          onChange={(e) => setQInput(e.target.value)}
        />
        <select
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value as ModerationStatus | "");
          }}
        >
          <option value="">Tất cả trạng thái</option>
          {(Object.keys(STATUS_LABEL) as ModerationStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
        <button className="btn btn-primary">Tìm</button>
      </form>
      <ErrorBox message={error} />

      <div className="card table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Ảnh</th>
              <th>Món</th>
              <th>Người đăng</th>
              <th>Ngày đăng</th>
              <th>Đánh giá</th>
              <th>Trạng thái</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((post) => (
              <tr key={post.id}>
                <td>
                  <ZoomImage src={post.imageUrl} alt={post.name} />
                </td>
                <td>
                  <b>{post.name}</b>
                  <div className="muted small">{post.category}</div>
                  <div className="muted small ellipsis">{post.address}</div>
                </td>
                <td>{post.authorName || "Ẩn danh"}</td>
                <td className="nowrap">{formatDate(post.createdAt)}</td>
                <td>
                  <button
                    className="btn btn-link"
                    onClick={() => setSelected(post)}
                  >
                    {post._count?.reviews ?? 0} đánh giá ›
                  </button>
                </td>
                <td>
                  <StatusBadge status={post.moderationStatus} />
                  {post.moderationNote && (
                    <div className="muted small">{post.moderationNote}</div>
                  )}
                </td>
                <td>
                  <div className="actions">
                    <ModerationActions
                      status={post.moderationStatus}
                      busy={false}
                      onDecide={(s, n) => moderate(post, s, n)}
                    />
                    <button
                      className="btn btn-danger"
                      onClick={() => deletePost(post)}
                    >
                      Xoá
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {data && data.items.length === 0 && (
              <tr>
                <td colSpan={7} className="empty">
                  Không có bài đăng nào.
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

function PostReviews({ post, onBack }: { post: FoodPost; onBack: () => void }) {
  const [data, setData] = useState<Paged<Review> | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    api<Paged<Review>>(
      `/admin/reviews?postId=${post.id}&page=${page}&pageSize=50`,
    )
      .then(setData)
      .catch((err) => setError(err.message));
  }, [post.id, page]);

  useEffect(load, [load]);

  const moderate = async (
    review: Review,
    s: "APPROVED" | "REJECTED",
    note?: string,
  ) => {
    try {
      await api(`/admin/reviews/${review.id}/moderation`, {
        method: "PATCH",
        body: { status: s, note },
      });
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const remove = async (review: Review) => {
    if (
      !window.confirm(
        "Xoá vĩnh viễn đánh giá này (kèm các trả lời của nó)? Không thể hoàn tác.",
      )
    )
      return;
    try {
      await api(`/admin/reviews/${review.id}`, { method: "DELETE" });
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div>
      <button className="btn btn-ghost" onClick={onBack}>
        ‹ Quay lại danh sách
      </button>
      <div className="card post-header">
        <div className="post-photo-gallery">
          {(post.imageUrls?.filter(Boolean).length
            ? post.imageUrls.filter(Boolean)
            : [post.imageUrl]
          ).map((imageUrl, index) => (
            <ZoomImage
              key={`${imageUrl}-${index}`}
              src={imageUrl}
              alt={`${post.name} - ảnh ${index + 1}`}
            />
          ))}
        </div>
        <div>
          <h2>{post.name}</h2>
          <div className="muted">
            {post.category} · {post.authorName || "Ẩn danh"} ·{" "}
            {formatDate(post.createdAt)}
          </div>
          <div className="muted small">📍 {post.address}</div>
          {post.caption && <p className="caption">{post.caption}</p>}
          <StatusBadge status={post.moderationStatus} />
        </div>
      </div>

      <h3>Đánh giá ({data?.total ?? 0})</h3>
      <ErrorBox message={error} />
      <div className="review-list">
        {data?.items.map((review) => (
          <div
            className={`card review-item ${review.parentId ? "reply" : ""}`}
            key={review.id}
          >
            <div className="row-between">
              <div>
                <b>{review.authorName || "Người dùng"}</b>{" "}
                <Stars value={review.rating} />
                {review.parentId && <span className="muted small"> · trả lời</span>}
                <div className="muted small">{formatDate(review.createdAt)}</div>
              </div>
              <StatusBadge status={review.moderationStatus} />
            </div>
            {review.comment && <p className="caption">{review.comment}</p>}
            {review.imageUrl && (
              <ZoomImage src={review.imageUrl} alt="Ảnh đánh giá" />
            )}
            <div className="actions">
              <ModerationActions
                status={review.moderationStatus}
                busy={false}
                onDecide={(s, n) => moderate(review, s, n)}
              />
              <button className="btn btn-danger" onClick={() => remove(review)}>
                Xoá
              </button>
            </div>
          </div>
        ))}
        {data && data.items.length === 0 && (
          <div className="empty">Bài này chưa có đánh giá nào.</div>
        )}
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
