import { Router, Request, Response } from "express";
import { prisma } from "../config/db";
import { AuthRequest, verifyToken } from "../middlewares/auth.middleware";
import { rankPostsByBayesianAverage } from "../utils/bayesianRanking";

const router = Router();

const MEDIA_SERVICE_URL = (
  process.env.MEDIA_SERVICE_URL || "http://localhost:3003"
).replace(/\/+$/, "");

const isValidCoord = (lat: number, lng: number) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat >= -90 &&
  lat <= 90 &&
  lng >= -180 &&
  lng <= 180;

type ParseOptionalIntResult =
  | { ok: true; value: number | null }
  | { ok: false; message: string };

type ParseStrictIntResult =
  | { ok: true; value: number }
  | { ok: false; message: string };

function parseOptionalPrice(raw: unknown): ParseOptionalIntResult {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, value: null };
  }

  const num = typeof raw === "number" ? raw : Number(String(raw).trim());
  if (!Number.isInteger(num) || !Number.isSafeInteger(num) || num <= 0) {
    return {
      ok: false,
      message: "Giá tham khảo (price) phải là số nguyên dương (VD: 30000).",
    };
  }

  return { ok: true, value: num };
}

function parseOptionalRating(raw: unknown): ParseOptionalIntResult {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, value: null };
  }

  const num = typeof raw === "number" ? raw : Number(String(raw).trim());
  if (!Number.isInteger(num) || num < 1 || num > 5) {
    return {
      ok: false,
      message: "Đánh giá sao (rating) phải là số nguyên từ 1 đến 5.",
    };
  }

  return { ok: true, value: num };
}

function parseStrictRating(raw: unknown): ParseStrictIntResult {
  const num = typeof raw === "number" ? raw : Number(String(raw ?? "").trim());
  if (!Number.isInteger(num) || num < 1 || num > 5) {
    return {
      ok: false,
      message: "Đánh giá sao (rating) bắt buộc là số nguyên từ 1 đến 5.",
    };
  }

  return { ok: true, value: num };
}

async function deleteImageFromMediaService(
  imageUrl?: string | null,
): Promise<void> {
  if (!imageUrl || !imageUrl.trim()) return;

  try {
    const res = await fetch(`${MEDIA_SERVICE_URL}/api/v1/media`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageUrl: imageUrl.trim() }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.warn(
        `[FoodService] Xóa ảnh trên media-service trả về ${res.status}: ${text}`,
      );
    }
  } catch (err) {
    console.warn("[FoodService] Không gọi được media-service để xóa ảnh:", err);
  }
}

// Home Map chung: lấy danh sách bài đăng mới nhất
router.get("/", async (_req: Request, res: Response): Promise<void> => {
  try {
    const posts = await prisma.foodPost.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    res.json({ success: true, data: posts });
  } catch (error) {
    console.error("[FoodService] GET /posts:", error);
    res
      .status(500)
      .json({ success: false, message: "Lỗi lấy danh sách bài đăng" });
  }
});

// Xếp hạng món ăn nổi bật bằng phương pháp trung bình Bayes
router.get("/rankings", async (req: Request, res: Response): Promise<void> => {
  try {
    const mParam = Number(req.query.m);
    const minReviewsWeight =
      Number.isFinite(mParam) && mParam >= 1 ? Math.floor(mParam) : 5;

    const posts = await prisma.foodPost.findMany({
      include: {
        reviews: {
          where: { rating: { not: null } },
          select: { rating: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 300,
    });

    const normalizedPosts = posts.map((post) => ({
      ...post,
      reviews: post.reviews
        .filter(
          (r): r is { rating: number } =>
            typeof r.rating === "number" && r.rating >= 1 && r.rating <= 5,
        )
        .map((r) => ({ rating: r.rating })),
    }));

    const ranked = rankPostsByBayesianAverage(normalizedPosts, {
      minReviewsWeight,
    }).map(({ post, reviewCount, avgRating, bayesScore }) => {
      const { reviews: _ignored, ...cleanPost } = post;
      return {
        ...cleanPost,
        reviewCount,
        avgRating,
        bayesScore,
      };
    });

    res.json({
      success: true,
      meta: { minReviewsWeight },
      data: ranked,
    });
  } catch (error) {
    console.error("[FoodService] GET /posts/rankings:", error);
    res
      .status(500)
      .json({ success: false, message: "Lỗi tính bảng xếp hạng món ăn" });
  }
});

// Profile riêng: lấy bài đăng của user hiện tại
router.get(
  "/me",
  verifyToken,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res
          .status(401)
          .json({ success: false, message: "Không xác định được người dùng" });
        return;
      }

      const posts = await prisma.foodPost.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
      });
      res.json({ success: true, data: posts });
    } catch (error) {
      console.error("[FoodService] GET /posts/me:", error);
      res
        .status(500)
        .json({ success: false, message: "Lỗi lấy bài đăng cá nhân" });
    }
  },
);

// Lấy danh sách đánh giá + bình luận nối tiếp + trả lời + ảnh đối chiếu của một bài đăng
router.get(
  "/:id/reviews",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const postId = String(req.params.id || "").trim();
      if (!postId) {
        res.status(400).json({ success: false, message: "Thiếu mã bài đăng" });
        return;
      }

      const reviews = await prisma.postReview.findMany({
        where: { postId },
        orderBy: { createdAt: "asc" },
      });

      const ratedItems = reviews.filter(
        (item): item is typeof item & { rating: number } =>
          typeof item.rating === "number" &&
          item.rating >= 1 &&
          item.rating <= 5,
      );

      const reviewCount = ratedItems.length;
      const avgRating =
        reviewCount > 0
          ? Number(
              (
                ratedItems.reduce((sum, item) => sum + item.rating, 0) /
                reviewCount
              ).toFixed(2),
            )
          : 0;

      res.json({
        success: true,
        data: {
          reviews,
          reviewCount,
          avgRating,
        },
      });
    } catch (error) {
      console.error("[FoodService] GET /posts/:id/reviews:", error);
      res
        .status(500)
        .json({ success: false, message: "Lỗi lấy danh sách đánh giá" });
    }
  },
);

// Lần đầu: lưu đánh giá sao (1-5) + bình luận + ảnh đối chiếu
// Các lần sau hoặc khi reply: lưu bình luận / ảnh nối tiếp và gửi thông báo
router.post(
  "/:id/reviews",
  verifyToken,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res
          .status(401)
          .json({ success: false, message: "Thiếu thông tin xác thực" });
        return;
      }

      const postId = String(req.params.id || "").trim();
      if (!postId) {
        res.status(400).json({ success: false, message: "Thiếu mã bài đăng" });
        return;
      }

      const post = await prisma.foodPost.findUnique({ where: { id: postId } });
      if (!post) {
        res
          .status(404)
          .json({ success: false, message: "Không tìm thấy bài đăng" });
        return;
      }

      const rawComment = req.body?.comment;
      const comment =
        typeof rawComment === "string" && rawComment.trim()
          ? rawComment.trim()
          : null;

      const rawImageUrl = req.body?.imageUrl;
      const imageUrl =
        typeof rawImageUrl === "string" && rawImageUrl.trim()
          ? rawImageUrl.trim()
          : null;

      const authorName =
        typeof req.body?.authorName === "string" && req.body.authorName.trim()
          ? req.body.authorName.trim()
          : req.user?.email || null;

      const rawParentId = req.body?.parentId;
      const requestedParentId =
        typeof rawParentId === "string" && rawParentId.trim()
          ? rawParentId.trim()
          : null;

      const parentReview = requestedParentId
        ? await prisma.postReview.findUnique({
            where: { id: requestedParentId },
          })
        : null;

      if (parentReview && parentReview.postId !== postId) {
        res.status(400).json({
          success: false,
          message: "Bình luận được trả lời không thuộc bài đăng này",
        });
        return;
      }

      const existingFirst = await prisma.postReview.findFirst({
        where: { postId, userId },
        orderBy: { createdAt: "asc" },
      });

      let ratingToSave: number | null = null;
      let parentIdToSave: string | null = parentReview ? parentReview.id : null;

      if (!existingFirst && !parentReview) {
        const parsedRating = parseStrictRating(req.body?.rating);
        if (!parsedRating.ok) {
          res
            .status(400)
            .json({ success: false, message: parsedRating.message });
          return;
        }
        ratingToSave = parsedRating.value;
        parentIdToSave = null;
      } else {
        if (!comment && !imageUrl) {
          res.status(400).json({
            success: false,
            message:
              "Vui lòng nhập bình luận hoặc chọn ảnh đối chiếu để gửi tiếp.",
          });
          return;
        }
        ratingToSave = null;
        if (!parentIdToSave && existingFirst) {
          parentIdToSave = existingFirst.id;
        }
      }

      const created = await prisma.postReview.create({
        data: {
          postId,
          userId,
          authorName,
          rating: ratingToSave,
          comment,
          imageUrl,
          parentId: parentIdToSave,
        },
      });

      const displayActor = authorName || "Một người dùng";

      if (parentReview && parentReview.userId !== userId) {
        await prisma.notification.create({
          data: {
            recipientUserId: parentReview.userId,
            actorUserId: userId,
            actorName: authorName,
            postId: post.id,
            postName: post.name,
            reviewId: created.id,
            type: "REVIEW_REPLY",
            message: `${displayActor} đã trả lời bình luận của bạn trên món "${post.name}".`,
          },
        });
      } else if (post.userId !== userId) {
        const notifMessage =
          ratingToSave !== null
            ? `${displayActor} đã đánh giá ${ratingToSave} sao cho món "${post.name}".`
            : `${displayActor} đã bình luận thêm trên món "${post.name}".`;

        await prisma.notification.create({
          data: {
            recipientUserId: post.userId,
            actorUserId: userId,
            actorName: authorName,
            postId: post.id,
            postName: post.name,
            reviewId: created.id,
            type: ratingToSave !== null ? "REVIEW_RATING" : "REVIEW_COMMENT",
            message: notifMessage,
          },
        });
      }

      res.status(201).json({
        success: true,
        data: created,
      });
    } catch (error) {
      console.error("[FoodService] POST /posts/:id/reviews:", error);
      res
        .status(500)
        .json({ success: false, message: "Không thể lưu đánh giá/bình luận" });
    }
  },
);

// Xóa đánh giá/bình luận của chính người dùng
router.delete(
  "/:id/reviews/:reviewId",
  verifyToken,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res
          .status(401)
          .json({ success: false, message: "Thiếu thông tin xác thực" });
        return;
      }

      const postId = String(req.params.id || "").trim();
      const reviewId = String(req.params.reviewId || "").trim();

      const review = await prisma.postReview.findUnique({
        where: { id: reviewId },
      });

      if (!review || review.postId !== postId) {
        res
          .status(404)
          .json({ success: false, message: "Không tìm thấy đánh giá" });
        return;
      }

      if (review.userId !== userId) {
        res.status(403).json({
          success: false,
          message: "Bạn chỉ có thể xóa đánh giá của chính mình",
        });
        return;
      }

      await deleteImageFromMediaService(review.imageUrl);
      await prisma.postReview.delete({ where: { id: reviewId } });

      res.json({
        success: true,
        message: "Đã xóa đánh giá",
        data: { id: reviewId },
      });
    } catch (error) {
      console.error(
        "[FoodService] DELETE /posts/:id/reviews/:reviewId:",
        error,
      );
      res
        .status(500)
        .json({ success: false, message: "Không thể xóa đánh giá" });
    }
  },
);

router.post(
  "/",
  verifyToken,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res
          .status(401)
          .json({ success: false, message: "Thiếu thông tin xác thực" });
        return;
      }

      const {
        name,
        category,
        caption,
        imageUrl,
        latitude,
        longitude,
        address,
        authorName,
        price,
        rating,
      } = req.body;

      const lat = Number(latitude);
      const lng = Number(longitude);

      if (!name || typeof name !== "string" || !name.trim()) {
        res
          .status(400)
          .json({ success: false, message: "Vui lòng nhập tên món hoặc quán" });
        return;
      }
      if (!imageUrl || typeof imageUrl !== "string" || !imageUrl.trim()) {
        res
          .status(400)
          .json({ success: false, message: "Thiếu đường dẫn ảnh (imageUrl)" });
        return;
      }
      if (!isValidCoord(lat, lng)) {
        res
          .status(400)
          .json({ success: false, message: "Tọa độ không hợp lệ" });
        return;
      }

      const parsedPrice = parseOptionalPrice(price);
      if (!parsedPrice.ok) {
        res.status(400).json({ success: false, message: parsedPrice.message });
        return;
      }

      const parsedRating = parseOptionalRating(rating);
      if (!parsedRating.ok) {
        res.status(400).json({ success: false, message: parsedRating.message });
        return;
      }

      const created = await prisma.foodPost.create({
        data: {
          userId,
          authorName:
            typeof authorName === "string" && authorName.trim()
              ? authorName.trim()
              : null,
          name: name.trim(),
          category:
            typeof category === "string" && category.trim()
              ? category.trim()
              : "Món ăn",
          caption: typeof caption === "string" ? caption.trim() : null,
          price: parsedPrice.value,
          rating: parsedRating.value,
          imageUrl: imageUrl.trim(),
          latitude: lat,
          longitude: lng,
          address:
            typeof address === "string" && address.trim()
              ? address.trim()
              : `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        },
      });

      res.status(201).json({ success: true, data: created });
    } catch (error) {
      console.error("[FoodService] POST /posts:", error);
      res
        .status(500)
        .json({ success: false, message: "Không thể lưu bài đăng" });
    }
  },
);

router.delete(
  "/:id",
  verifyToken,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res
          .status(401)
          .json({ success: false, message: "Thiếu thông tin xác thực" });
        return;
      }

      const postId = String(req.params.id || "").trim();
      if (!postId) {
        res
          .status(400)
          .json({ success: false, message: "Thiếu mã bài đăng hợp lệ" });
        return;
      }

      const existingPost = await prisma.foodPost.findUnique({
        where: { id: postId },
        include: {
          reviews: {
            select: { imageUrl: true },
          },
        },
      });

      if (!existingPost) {
        res
          .status(404)
          .json({ success: false, message: "Không tìm thấy bài đăng" });
        return;
      }

      if (existingPost.userId !== userId) {
        res.status(403).json({
          success: false,
          message: "Bạn không có quyền xóa bài đăng của người khác",
        });
        return;
      }

      await deleteImageFromMediaService(existingPost.imageUrl);
      for (const review of existingPost.reviews) {
        await deleteImageFromMediaService(review.imageUrl);
      }

      await prisma.foodPost.delete({
        where: { id: postId },
      });

      res.json({
        success: true,
        message: "Đã xóa bài đăng và ảnh liên quan",
        data: { id: postId },
      });
    } catch (error) {
      console.error("[FoodService] DELETE /posts/:id:", error);
      res
        .status(500)
        .json({ success: false, message: "Không thể xóa bài đăng" });
    }
  },
);

export default router;
