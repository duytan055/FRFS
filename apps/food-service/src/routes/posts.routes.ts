import { Router, Request, Response } from "express";
import { prisma } from "../config/db";
import {
  AuthRequest,
  optionalAuth,
  verifyToken,
} from "../middlewares/auth.middleware";
import { rankPostsByBayesianAverage } from "../utils/bayesianRanking";
import { notifyForVisibleReview } from "../utils/reviewNotifications";
import { deleteImageFromMediaService } from "../utils/media";

const router = Router();

const isValidCoord = (lat: number, lng: number) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat >= -90 &&
  lat <= 90 &&
  lng >= -180 &&
  lng <= 180;

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value,
  );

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


// Home Map chung: lấy danh sách bài đăng mới nhất (chỉ bài đã được duyệt)
router.get("/", async (_req: Request, res: Response): Promise<void> => {
  try {
    const posts = await prisma.foodPost.findMany({
      where: { moderationStatus: "APPROVED" },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    const reviewStats = posts.length
      ? await prisma.postReview.groupBy({
          by: ["postId"],
          where: {
            postId: { in: posts.map((post) => post.id) },
            rating: { gte: 1, lte: 5 },
            moderationStatus: "APPROVED",
          },
          _avg: { rating: true },
          _count: { rating: true },
        })
      : [];
    const statsByPostId = new Map(
      reviewStats.map((stats) => [
        stats.postId,
        {
          avgRating: Number((stats._avg.rating ?? 0).toFixed(2)),
          reviewCount: stats._count.rating,
        },
      ]),
    );
    const postsWithReviewStats = posts.map((post) => ({
      ...post,
      avgRating: statsByPostId.get(post.id)?.avgRating ?? 0,
      reviewCount: statsByPostId.get(post.id)?.reviewCount ?? 0,
    }));

    res.json({ success: true, data: postsWithReviewStats });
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
      where: { moderationStatus: "APPROVED" },
      include: {
        reviews: {
          where: { rating: { not: null }, moderationStatus: "APPROVED" },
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

// Lấy danh sách đánh giá + bình luận nối tiếp + trả lời + ảnh đối chiếu của một bài đăng.
// Công khai: chỉ đánh giá đã duyệt. Người đăng nhập thấy thêm đánh giá đang chờ duyệt của chính mình.
router.get(
  "/:id/reviews",
  optionalAuth,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const postId = String(req.params.id || "").trim();
      if (!postId) {
        res.status(400).json({ success: false, message: "Thiếu mã bài đăng" });
        return;
      }

      const viewerId = req.user?.userId;
      const reviews = await prisma.postReview.findMany({
        where: {
          postId,
          OR: [
            { moderationStatus: "APPROVED" },
            ...(viewerId
              ? [{ userId: viewerId, moderationStatus: "PENDING" }]
              : []),
          ],
        },
        orderBy: { createdAt: "asc" },
      });
      const reviewIds = reviews.map((review) => review.id);
      const [likeCounts, viewerLikes] = reviewIds.length
        ? await Promise.all([
            prisma.postReviewLike.groupBy({
              by: ["reviewId"],
              where: { reviewId: { in: reviewIds } },
              _count: { reviewId: true },
            }),
            viewerId
              ? prisma.postReviewLike.findMany({
                  where: { reviewId: { in: reviewIds }, userId: viewerId },
                  select: { reviewId: true },
                })
              : Promise.resolve([]),
          ])
        : [[], []];
      const likeCountByReviewId = new Map(
        likeCounts.map((item) => [item.reviewId, item._count.reviewId]),
      );
      const viewerLikedReviewIds = new Set(
        viewerLikes.map((like) => like.reviewId),
      );
      const reviewsWithLikes = reviews.map((review) => ({
        ...review,
        likeCount: likeCountByReviewId.get(review.id) ?? 0,
        likedByMe: viewerLikedReviewIds.has(review.id),
      }));

      // Điểm trung bình chỉ tính trên đánh giá đã duyệt
      const ratedItems = reviews.filter(
        (item) => item.moderationStatus === "APPROVED",
      ).filter(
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
          reviews: reviewsWithLikes,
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

router.post(
  "/:id/reviews/:reviewId/like",
  verifyToken,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "Vui lòng đăng nhập để thích bình luận.",
        });
        return;
      }

      const postId = String(req.params.id || "").trim();
      const reviewId = String(req.params.reviewId || "").trim();
      if (!isUuid(postId) || !isUuid(reviewId)) {
        res.status(400).json({
          success: false,
          message: "Mã bài đăng hoặc bình luận không hợp lệ.",
        });
        return;
      }

      const review = await prisma.postReview.findFirst({
        where: {
          id: reviewId,
          postId,
          moderationStatus: "APPROVED",
          post: { moderationStatus: "APPROVED" },
        },
        select: { id: true },
      });
      if (!review) {
        res.status(404).json({
          success: false,
          message: "Không tìm thấy bình luận.",
        });
        return;
      }

      const result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`
          SELECT 1 AS locked
          FROM pg_advisory_xact_lock(hashtext(${reviewId}), hashtext(${userId}))
        `;

        const key = { reviewId_userId: { reviewId, userId } };
        const existing = await tx.postReviewLike.findUnique({ where: key });
        const likedByMe = !existing;

        if (existing) {
          await tx.postReviewLike.delete({ where: key });
        } else {
          await tx.postReviewLike.create({ data: { reviewId, userId } });
        }

        const likeCount = await tx.postReviewLike.count({
          where: { reviewId },
        });
        return { likeCount, likedByMe };
      });

      res.json({ success: true, data: { reviewId, ...result } });
    } catch (error) {
      console.error("[FoodService] POST /posts/:id/reviews/:reviewId/like:", error);
      res.status(500).json({
        success: false,
        message: "Không thể cập nhật lượt thích.",
      });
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
      if (!post || post.moderationStatus !== "APPROVED") {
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

      if (!comment || !imageUrl) {
        res.status(400).json({
          success: false,
          message: "Vui lòng nhập bình luận và chọn ảnh để gửi.",
        });
        return;
      }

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

      if (
        parentReview &&
        (parentReview.postId !== postId ||
          parentReview.moderationStatus !== "APPROVED")
      ) {
        res.status(400).json({
          success: false,
          message: "Không thể trả lời bình luận này",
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
        ratingToSave = null;
        if (!parentIdToSave && existingFirst) {
          parentIdToSave = existingFirst.id;
        }
      }

      // Có ảnh thì chờ admin duyệt, không có ảnh thì hiển thị ngay
      const needsModeration = !!imageUrl;

      const created = await prisma.postReview.create({
        data: {
          postId,
          userId,
          authorName,
          rating: ratingToSave,
          comment,
          imageUrl,
          parentId: parentIdToSave,
          moderationStatus: needsModeration ? "PENDING" : "APPROVED",
        },
      });

      // Thông báo chỉ gửi khi đánh giá đã hiển thị; đánh giá chờ duyệt sẽ thông báo lúc admin duyệt
      if (!needsModeration) {
        await notifyForVisibleReview(
          created,
          post,
          parentReview ? parentReview.userId : null,
        );
      }

      res.status(201).json({
        success: true,
        message: needsModeration
          ? "Đánh giá có ảnh của bạn đang chờ quản trị viên duyệt."
          : "Đã đăng đánh giá",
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
        imageUrls,
        latitude,
        longitude,
        address,
        authorName,
        price,
        rating,
      } = req.body;

      const lat = Number(latitude);
      const lng = Number(longitude);
      const postImageUrls =
        imageUrls === undefined
          ? typeof imageUrl === "string" && imageUrl.trim()
            ? [imageUrl.trim()]
            : []
          : Array.isArray(imageUrls) &&
              imageUrls.length >= 1 &&
              imageUrls.length <= 5 &&
              imageUrls.every(
                (url: unknown) => typeof url === "string" && url.trim(),
              )
            ? imageUrls.map((url: string) => url.trim())
            : null;

      if (!name || typeof name !== "string" || !name.trim()) {
        res
          .status(400)
          .json({ success: false, message: "Vui lòng nhập tên món hoặc quán" });
        return;
      }
      if (!postImageUrls) {
        res.status(400).json({
          success: false,
          message: "Bài đăng cần từ 1 đến 5 đường dẫn ảnh hợp lệ (imageUrls).",
        });
        return;
      }
      if (postImageUrls.length === 0) {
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
          imageUrl: postImageUrls[0],
          imageUrls: postImageUrls,
          latitude: lat,
          longitude: lng,
          address:
            typeof address === "string" && address.trim()
              ? address.trim()
              : `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          // Bài đăng mới luôn chờ admin duyệt ảnh trước khi hiển thị
          moderationStatus: "PENDING",
        },
      });

      res.status(201).json({
        success: true,
        message: "Bài đăng của bạn đang chờ quản trị viên duyệt.",
        data: created,
      });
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

      for (const imageUrl of new Set([
        existingPost.imageUrl,
        ...existingPost.imageUrls,
      ])) {
        await deleteImageFromMediaService(imageUrl);
      }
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
