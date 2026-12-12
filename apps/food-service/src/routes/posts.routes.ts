import { Router, Request, Response } from "express";
import { prisma } from "../config/db";
import { AuthRequest, verifyToken } from "../middlewares/auth.middleware";

const router = Router();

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

const MEDIA_SERVICE_URL = (
  process.env.MEDIA_SERVICE_URL || "http://localhost:3003"
).replace(/\/+$/, "");

async function deleteImageFromMediaService(imageUrl: string): Promise<void> {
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
