import { Request, Response } from "express";
import { prisma } from "../config/db";
import { AuthRequest } from "../middlewares/auth.middleware";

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

export const getPublicPosts = async (
  _req: Request,
  res: Response,
): Promise<void> => {
  try {
    const posts = await prisma.foodPost.findMany({
      where: { moderationStatus: "APPROVED" },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    res.json({ success: true, data: posts });
  } catch (error) {
    console.error("[FoodService] getPublicPosts:", error);
    res
      .status(500)
      .json({ success: false, message: "Lỗi lấy danh sách bài đăng" });
  }
};

export const getMyPosts = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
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
    console.error("[FoodService] getMyPosts:", error);
    res
      .status(500)
      .json({ success: false, message: "Lỗi lấy bài đăng cá nhân" });
  }
};

export const createPost = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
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
      res.status(400).json({
        success: false,
        message: "Tọa độ (latitude, longitude) không hợp lệ",
      });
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
        moderationStatus: "PENDING",
      },
    });

    res.status(201).json({ success: true, data: created });
  } catch (error) {
    console.error("[FoodService] createPost:", error);
    res.status(500).json({ success: false, message: "Không thể lưu bài đăng" });
  }
};
