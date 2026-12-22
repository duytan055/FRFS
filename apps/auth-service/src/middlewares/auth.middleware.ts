import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../config/db";

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    email: string;
    role?: string;
  };
}

// Dùng sau verifyToken: chỉ cho tài khoản ADMIN đang hoạt động đi tiếp.
// Kiểm tra trực tiếp trong database để quyền bị thu hồi có hiệu lực ngay.
export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const userId = req.user?.userId;
  if (!userId) {
    res.status(401).json({ success: false, message: "Thiếu token xác thực" });
    return;
  }
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, status: true },
    });
    if (!user || user.role !== "ADMIN" || user.status === "LOCKED") {
      res
        .status(403)
        .json({ success: false, message: "Bạn không có quyền quản trị" });
      return;
    }
    req.user!.role = user.role;
    next();
  } catch (error) {
    console.error("requireAdmin error:", error);
    res.status(500).json({ success: false, message: "Lỗi kiểm tra quyền" });
  }
};

export const verifyToken = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ success: false, message: "Thiếu token xác thực" });
    return;
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.error("Thiếu cấu hình JWT_SECRET");
    res
      .status(500)
      .json({ success: false, message: "Lỗi cấu hình xác thực máy chủ" });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ success: false, message: "Thiếu token xác thực" });
    return;
  }

  let decoded: {
    userId: string;
    email: string;
    role?: string;
  };
  try {
    decoded = jwt.verify(token, secret) as typeof decoded;
  } catch (error: unknown) {
    console.error("JWT Verify Error:", error);
    res.status(401).json({
      success: false,
      message: "Token không hợp lệ hoặc đã hết hạn",
    });
    return;
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { status: true },
    });
    if (!user || user.status !== "ACTIVE") {
      res.status(403).json({
        success: false,
        code: "ACCOUNT_LOCKED",
        message: "Tài khoản của bạn đã bị khóa hoặc không còn tồn tại",
      });
      return;
    }

    req.user = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
    };
    next();
  } catch (error: unknown) {
    console.error("verifyToken account status check error:", error);
    res.status(500).json({
      success: false,
      message: "Lỗi kiểm tra trạng thái tài khoản",
    });
  }
};
