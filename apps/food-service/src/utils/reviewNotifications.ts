import { prisma } from "../config/db";

type ReviewLike = {
  id: string;
  postId: string;
  userId: string;
  authorName: string | null;
  rating: number | null;
  parentId: string | null;
};

type PostLike = { id: string; name: string; userId: string };

// Gửi thông báo cho chủ bài đăng / người được trả lời khi một đánh giá được hiển thị công khai.
// Gọi ngay khi đánh giá không có ảnh, hoặc khi admin duyệt đánh giá có ảnh.
export async function notifyForVisibleReview(
  review: ReviewLike,
  post: PostLike,
  replyTargetUserId?: string | null,
): Promise<void> {
  const displayActor = review.authorName || "Một người dùng";

  if (replyTargetUserId && replyTargetUserId !== review.userId) {
    await prisma.notification.create({
      data: {
        recipientUserId: replyTargetUserId,
        actorUserId: review.userId,
        actorName: review.authorName,
        postId: post.id,
        postName: post.name,
        reviewId: review.id,
        type: "REVIEW_REPLY",
        message: `${displayActor} đã trả lời bình luận của bạn trên món "${post.name}".`,
      },
    });
    return;
  }

  if (post.userId !== review.userId) {
    const isRating = review.rating !== null;
    await prisma.notification.create({
      data: {
        recipientUserId: post.userId,
        actorUserId: review.userId,
        actorName: review.authorName,
        postId: post.id,
        postName: post.name,
        reviewId: review.id,
        type: isRating ? "REVIEW_RATING" : "REVIEW_COMMENT",
        message: isRating
          ? `${displayActor} đã đánh giá ${review.rating} sao cho món "${post.name}".`
          : `${displayActor} đã bình luận thêm trên món "${post.name}".`,
      },
    });
  }
}

// Thông báo kết quả kiểm duyệt cho người đăng.
export async function notifyModerationResult(params: {
  recipientUserId: string;
  adminUserId: string;
  post: { id: string; name: string };
  reviewId?: string | null;
  kind: "POST" | "REVIEW";
  approved: boolean;
  note?: string | null;
}): Promise<void> {
  const { recipientUserId, adminUserId, post, reviewId, kind, approved, note } =
    params;
  const what =
    kind === "POST" ? `Bài đăng "${post.name}"` : `Đánh giá của bạn trên món "${post.name}"`;
  const message = approved
    ? `${what} đã được duyệt và hiển thị công khai.`
    : `${what} không được duyệt${note ? `: ${note}` : "."}`;

  await prisma.notification.create({
    data: {
      recipientUserId,
      actorUserId: adminUserId,
      actorName: "Quản trị viên",
      postId: post.id,
      postName: post.name,
      reviewId: reviewId ?? null,
      type: `${kind}_${approved ? "APPROVED" : "REJECTED"}`,
      message,
    },
  });
}
