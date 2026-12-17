import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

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

export const verifyToken = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  try {
    const decoded = decodeBearer(req);
    if (!decoded) {
      res
        .status(401)
        .json({ success: false, message: "Thiếu token xác thực" });
      return;
    }
    req.user = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
    };
    next();
  } catch (error: any) {
    console.error("JWT Verify Error:", error);
    res.status(401).json({
      success: false,
      message: "Token không hợp lệ hoặc đã hết hạn",
    });
  }
};

// Không bắt buộc đăng nhập: có token hợp lệ thì gắn req.user, không có thì bỏ qua.
export const optionalAuth = (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): void => {
  try {
    const decoded = decodeBearer(req);
    if (decoded) {
      req.user = {
        userId: decoded.userId,
        email: decoded.email,
        role: decoded.role,
      };
    }
  } catch {
    // Token hỏng hoặc hết hạn: coi như khách
  }
  next();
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
