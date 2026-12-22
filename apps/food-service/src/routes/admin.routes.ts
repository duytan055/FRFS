import { Router, Response } from "express";
import { prisma } from "../config/db";
import {
  AuthRequest,
  requireAdmin,
  verifyToken,
} from "../middlewares/auth.middleware";
import { deleteImageFromMediaService } from "../utils/media";
import {
  notifyForVisibleReview,
  notifyModerationResult,
} from "../utils/reviewNotifications";

// API dành cho trang quản trị. Mọi route đều yêu cầu token có role ADMIN.
const router = Router();
router.use(verifyToken, requireAdmin);

const STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
type ModerationStatus = (typeof STATUSES)[number];

const parseStatusFilter = (raw: unknown): ModerationStatus | undefined => {
  const value = String(raw ?? "").toUpperCase();
  return (STATUSES as readonly string[]).includes(value)
    ? (value as ModerationStatus)
    : undefined;
};

const parsePaging = (query: AuthRequest["query"]) => {
  const page = Math.max(1, Math.floor(Number(query.page) || 1));
  const pageSize = Math.min(
    100,
    Math.max(1, Math.floor(Number(query.pageSize) || 20)),
  );
  return { page, pageSize, skip: (page - 1) * pageSize };
};

const parseModerationBody = (
  body: any,
): { ok: true; status: "APPROVED" | "REJECTED"; note: string | null } | {
  ok: false;
  message: string;
} => {
  const status = String(body?.status ?? "").toUpperCase();
  if (status !== "APPROVED" && status !== "REJECTED") {
    return {
      ok: false,
      message: "Trạng thái duyệt phải là APPROVED hoặc REJECTED",
    };
  }
  const note =
    typeof body?.note === "string" && body.note.trim()
      ? body.note.trim().slice(0, 500)
      : null;
  return { ok: true, status, note };
};

const countByStatus = async (model: "foodPost" | "postReview") => {
  const rows =
    model === "foodPost"
      ? await prisma.foodPost.groupBy({
          by: ["moderationStatus"],
          _count: { _all: true },
        })
      : await prisma.postReview.groupBy({
          by: ["moderationStatus"],
          _count: { _all: true },
        });
  const result = { PENDING: 0, APPROVED: 0, REJECTED: 0, total: 0 };
  for (const row of rows) {
    const key = row.moderationStatus as ModerationStatus;
    if (key in result) result[key] = row._count._all;
    result.total += row._count._all;
  }
  return result;
};

// ---------- Thống kê ----------
router.get("/stats", async (_req: AuthRequest, res: Response) => {
  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [posts, reviews, postsLast7Days, reviewsLast7Days] =
      await Promise.all([
        countByStatus("foodPost"),
        countByStatus("postReview"),
        prisma.foodPost.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
        prisma.postReview.count({
          where: { createdAt: { gte: sevenDaysAgo } },
        }),
      ]);
    res.json({
      success: true,
      data: { posts, reviews, postsLast7Days, reviewsLast7Days },
    });
  } catch (error) {
    console.error("[Admin] GET /stats:", error);
    res.status(500).json({ success: false, message: "Lỗi lấy thống kê" });
  }
});

// ---------- Số liệu cho biểu đồ ----------
const parseDays = (raw: unknown) => {
  const n = Math.floor(Number(raw) || 30);
  return [7, 30, 90].includes(n) ? n : 30;
};

router.get("/stats/charts", async (req: AuthRequest, res: Response) => {
  try {
    const days = parseDays(req.query.days);

    // Số bài đăng & đánh giá mỗi ngày (giờ Việt Nam), ngày trống = 0
    const daily = await prisma.$queryRaw<
      { day: string; posts: number; reviews: number }[]
    >`
      WITH d AS (
        SELECT generate_series(
          (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - (${days}::int - 1),
          (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
          interval '1 day'
        )::date AS day
      )
      SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
        (SELECT count(*)::int FROM food_schema.food_posts p
          WHERE (p.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = d.day) AS posts,
        (SELECT count(*)::int FROM food_schema.post_reviews r
          WHERE (r.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = d.day) AS reviews
      FROM d ORDER BY d.day`;

    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [categoryRows, ratingRows] = await Promise.all([
      // Bài đăng theo danh mục (trong khoảng thời gian đã chọn)
      prisma.foodPost.groupBy({
        by: ["category"],
        where: { createdAt: { gte: since } },
        _count: { _all: true },
      }),
      // Món được đánh giá cao nhất (toàn thời gian, chỉ đánh giá đã duyệt)
      prisma.postReview.groupBy({
        by: ["postId"],
        where: { rating: { not: null }, moderationStatus: "APPROVED" },
        _avg: { rating: true },
        _count: { rating: true },
      }),
    ]);

    const topIds = ratingRows
      .sort(
        (a, b) =>
          (b._avg.rating ?? 0) - (a._avg.rating ?? 0) ||
          b._count.rating - a._count.rating,
      )
      .slice(0, 5);
    const topPosts = await prisma.foodPost.findMany({
      where: { id: { in: topIds.map((r) => r.postId) } },
      select: { id: true, name: true },
    });
    const nameById = new Map(topPosts.map((p) => [p.id, p.name]));

    res.json({
      success: true,
      data: {
        days,
        daily,
        categories: categoryRows
          .map((c) => ({ category: c.category, count: c._count._all }))
          .sort((a, b) => b.count - a.count),
        topRated: topIds
          .filter((r) => nameById.has(r.postId))
          .map((r) => ({
            id: r.postId,
            name: nameById.get(r.postId)!,
            avgRating: Math.round((r._avg.rating ?? 0) * 10) / 10,
            ratingCount: r._count.rating,
          })),
      },
    });
  } catch (error) {
    console.error("[Admin] GET /stats/charts:", error);
    res
      .status(500)
      .json({ success: false, message: "Lỗi lấy dữ liệu biểu đồ" });
  }
});

// ---------- Bài đăng ----------
router.get("/posts", async (req: AuthRequest, res: Response) => {
  try {
    const status = parseStatusFilter(req.query.status);
    const q = String(req.query.q ?? "").trim();
    const userId = String(req.query.userId ?? "").trim();
    const { page, pageSize, skip } = parsePaging(req.query);

    const where = {
      ...(status ? { moderationStatus: status } : {}),
      ...(userId ? { userId } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { address: { contains: q, mode: "insensitive" as const } },
              { authorName: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.foodPost.findMany({
        where,
        // Hàng chờ duyệt: cũ nhất lên trước; còn lại: mới nhất lên trước
        orderBy: { createdAt: status === "PENDING" ? "asc" : "desc" },
        skip,
        take: pageSize,
        include: { _count: { select: { reviews: true } } },
      }),
      prisma.foodPost.count({ where }),
    ]);

    res.json({ success: true, data: { items, total, page, pageSize } });
  } catch (error) {
    console.error("[Admin] GET /posts:", error);
    res
      .status(500)
      .json({ success: false, message: "Lỗi lấy danh sách bài đăng" });
  }
});

router.get("/posts/:id", async (req: AuthRequest, res: Response) => {
  try {
    const post = await prisma.foodPost.findUnique({
      where: { id: String(req.params.id) },
      include: { reviews: { orderBy: { createdAt: "asc" } } },
    });
    if (!post) {
      res
        .status(404)
        .json({ success: false, message: "Không tìm thấy bài đăng" });
      return;
    }
    res.json({ success: true, data: post });
  } catch (error) {
    console.error("[Admin] GET /posts/:id:", error);
    res.status(500).json({ success: false, message: "Lỗi lấy bài đăng" });
  }
});

router.patch(
  "/posts/:id/moderation",
  async (req: AuthRequest, res: Response) => {
    try {
      const parsed = parseModerationBody(req.body);
      if (!parsed.ok) {
        res.status(400).json({ success: false, message: parsed.message });
        return;
      }

      const post = await prisma.foodPost.findUnique({
        where: { id: String(req.params.id) },
      });
      if (!post) {
        res
          .status(404)
          .json({ success: false, message: "Không tìm thấy bài đăng" });
        return;
      }

      const updated = await prisma.foodPost.update({
        where: { id: post.id },
        data: {
          moderationStatus: parsed.status,
          moderationNote: parsed.note,
          moderatedAt: new Date(),
        },
      });

      if (post.moderationStatus !== parsed.status) {
        await notifyModerationResult({
          recipientUserId: post.userId,
          adminUserId: req.user!.userId,
          post,
          kind: "POST",
          approved: parsed.status === "APPROVED",
          note: parsed.note,
        }).catch((err) =>
          console.warn("[Admin] Không gửi được thông báo duyệt bài:", err),
        );
      }

      res.json({ success: true, data: updated });
    } catch (error) {
      console.error("[Admin] PATCH /posts/:id/moderation:", error);
      res
        .status(500)
        .json({ success: false, message: "Không cập nhật được trạng thái" });
    }
  },
);

router.delete("/posts/:id", async (req: AuthRequest, res: Response) => {
  try {
    const post = await prisma.foodPost.findUnique({
      where: { id: String(req.params.id) },
      include: {
        reviews: { select: { imageUrl: true } },
      },
    });
    if (!post) {
      res
        .status(404)
        .json({ success: false, message: "Không tìm thấy bài đăng" });
      return;
    }

    for (const imageUrl of new Set([post.imageUrl, ...post.imageUrls])) {
      await deleteImageFromMediaService(imageUrl);
    }
    for (const review of post.reviews) {
      await deleteImageFromMediaService(review.imageUrl);
    }
    await prisma.foodPost.delete({ where: { id: post.id } });

    res.json({ success: true, data: { id: post.id } });
  } catch (error) {
    console.error("[Admin] DELETE /posts/:id:", error);
    res.status(500).json({ success: false, message: "Không xoá được bài đăng" });
  }
});

// ---------- Đánh giá / bình luận ----------
router.get("/reviews", async (req: AuthRequest, res: Response) => {
  try {
    const status = parseStatusFilter(req.query.status);
    const postId = String(req.query.postId ?? "").trim();
    const { page, pageSize, skip } = parsePaging(req.query);

    const where = {
      ...(status ? { moderationStatus: status } : {}),
      ...(postId ? { postId } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.postReview.findMany({
        where,
        orderBy: { createdAt: status === "PENDING" ? "asc" : "desc" },
        skip,
        take: pageSize,
        include: {
          post: { select: { id: true, name: true, imageUrl: true } },
        },
      }),
      prisma.postReview.count({ where }),
    ]);

    res.json({ success: true, data: { items, total, page, pageSize } });
  } catch (error) {
    console.error("[Admin] GET /reviews:", error);
    res
      .status(500)
      .json({ success: false, message: "Lỗi lấy danh sách đánh giá" });
  }
});

router.patch(
  "/reviews/:id/moderation",
  async (req: AuthRequest, res: Response) => {
    try {
      const parsed = parseModerationBody(req.body);
      if (!parsed.ok) {
        res.status(400).json({ success: false, message: parsed.message });
        return;
      }

      const review = await prisma.postReview.findUnique({
        where: { id: String(req.params.id) },
        include: { post: true, parent: { select: { userId: true } } },
      });
      if (!review) {
        res
          .status(404)
          .json({ success: false, message: "Không tìm thấy đánh giá" });
        return;
      }

      const wasApproved = review.moderationStatus === "APPROVED";
      const updated = await prisma.postReview.update({
        where: { id: review.id },
        data: {
          moderationStatus: parsed.status,
          moderationNote: parsed.note,
          moderatedAt: new Date(),
        },
      });

      if (review.moderationStatus !== parsed.status) {
        const approved = parsed.status === "APPROVED";
        try {
          // Lần đầu hiển thị: gửi thông báo cho chủ bài / người được trả lời như đánh giá bình thường
          if (approved && !wasApproved) {
            await notifyForVisibleReview(
              review,
              review.post,
              review.parent?.userId ?? null,
            );
          }
          await notifyModerationResult({
            recipientUserId: review.userId,
            adminUserId: req.user!.userId,
            post: review.post,
            reviewId: review.id,
            kind: "REVIEW",
            approved,
            note: parsed.note,
          });
        } catch (err) {
          console.warn("[Admin] Không gửi được thông báo duyệt đánh giá:", err);
        }
      }

      res.json({ success: true, data: updated });
    } catch (error) {
      console.error("[Admin] PATCH /reviews/:id/moderation:", error);
      res
        .status(500)
        .json({ success: false, message: "Không cập nhật được trạng thái" });
    }
  },
);

router.delete("/reviews/:id", async (req: AuthRequest, res: Response) => {
  try {
    const review = await prisma.postReview.findUnique({
      where: { id: String(req.params.id) },
      include: { replies: { select: { imageUrl: true } } },
    });
    if (!review) {
      res
        .status(404)
        .json({ success: false, message: "Không tìm thấy đánh giá" });
      return;
    }

    // Xoá đánh giá sẽ xoá luôn các trả lời của nó (onDelete: Cascade)
    await deleteImageFromMediaService(review.imageUrl);
    for (const reply of review.replies) {
      await deleteImageFromMediaService(reply.imageUrl);
    }
    await prisma.postReview.delete({ where: { id: review.id } });

    res.json({ success: true, data: { id: review.id } });
  } catch (error) {
    console.error("[Admin] DELETE /reviews/:id:", error);
    res.status(500).json({ success: false, message: "Không xoá được đánh giá" });
  }
});

export default router;
