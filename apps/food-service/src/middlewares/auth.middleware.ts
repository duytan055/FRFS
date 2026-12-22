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

type TokenPayload = { userId: string; email: string; role?: string };

const decodeBearer = (req: Request): TokenPayload | null => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  return jwt.verify(token, process.env.JWT_SECRET as string) as TokenPayload;
};

export const verifyToken = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  let decoded: TokenPayload | null;
  try {
    decoded = decodeBearer(req);
  } catch (error: unknown) {
    console.error("JWT Verify Error:", error);
    res.status(401).json({
      success: false,
      message: "Token không hợp lệ hoặc đã hết hạn",
    });
    return;
  }
  if (!decoded) {
    res.status(401).json({ success: false, message: "Thiếu token xác thực" });
    return;
  }

  try {
    const users = await prisma.$queryRaw<{ status: string }[]>`
      SELECT status
      FROM auth_schema.users
      WHERE id = ${decoded.userId}::uuid
      LIMIT 1
    `;
    if (!users[0] || users[0].status !== "ACTIVE") {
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
    console.error("Account status check error:", error);
    res.status(500).json({
      success: false,
      message: "Lỗi kiểm tra trạng thái tài khoản",
    });
  }
};

// Không bắt buộc đăng nhập: có token hợp lệ thì gắn req.user, không có thì bỏ qua.
export const optionalAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  let decoded: TokenPayload | null;
  try {
    decoded = decodeBearer(req);
  } catch {
    next();
    return;
  }
  if (!decoded) {
    next();
    return;
  }

  try {
    const users = await prisma.$queryRaw<{ status: string }[]>`
      SELECT status
      FROM auth_schema.users
      WHERE id = ${decoded.userId}::uuid
      LIMIT 1
    `;
    if (!users[0] || users[0].status !== "ACTIVE") {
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
    console.error("Optional auth account status check error:", error);
    res.status(500).json({
      success: false,
      message: "Lỗi kiểm tra trạng thái tài khoản",
    });
  }
};

// Dùng sau verifyToken: chỉ tài khoản có role ADMIN trong token mới đi tiếp.
export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  if (req.user?.role !== "ADMIN") {
    res
      .status(403)
      .json({ success: false, message: "Bạn không có quyền quản trị" });
    return;
  }
  next();
};
