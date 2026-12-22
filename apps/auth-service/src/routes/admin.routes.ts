import { Router, Response } from "express";
import { prisma } from "../config/db";
import {
  AuthRequest,
  requireAdmin,
  verifyToken,
} from "../middlewares/auth.middleware";
import { clearLoginAttempts } from "../services/auth.service";

// Quản lý người dùng cho trang quản trị. Được gắn tại /api/v1/admin/users.
const router = Router();
router.use(verifyToken, requireAdmin);

const USER_STATUSES = ["ACTIVE", "LOCKED"] as const;

// Trang quản trị chỉ quản lý người dùng thường; tài khoản admin không hiển thị và không sửa được ở đây.
const ONLY_USERS = { role: "USER" };

// Thống kê người dùng
router.get("/stats", async (_req: AuthRequest, res: Response) => {
  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [total, locked, newLast7Days] = await Promise.all([
      prisma.user.count({ where: ONLY_USERS }),
      prisma.user.count({ where: { ...ONLY_USERS, status: "LOCKED" } }),
      prisma.user.count({
        where: { ...ONLY_USERS, createdAt: { gte: sevenDaysAgo } },
      }),
    ]);
    res.json({
      success: true,
      data: { total, active: total - locked, locked, newLast7Days },
    });
  } catch (error) {
    console.error("[Admin] GET /users/stats:", error);
    res.status(500).json({ success: false, message: "Lỗi lấy thống kê" });
  }
});

// Người dùng mới mỗi ngày (giờ Việt Nam), chỉ tính người dùng thường
router.get("/stats/daily", async (req: AuthRequest, res: Response) => {
  try {
    const n = Math.floor(Number(req.query.days) || 30);
    const days = [7, 30, 90].includes(n) ? n : 30;
    const daily = await prisma.$queryRaw<{ day: string; users: number }[]>`
      WITH d AS (
        SELECT generate_series(
          (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - (${days}::int - 1),
          (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
          interval '1 day'
        )::date AS day
      )
      SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
        (SELECT count(*)::int FROM auth_schema.users u
          WHERE u.role = 'USER'
            AND (u.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = d.day) AS users
      FROM d ORDER BY d.day`;
    res.json({ success: true, data: { days, daily } });
  } catch (error) {
    console.error("[Admin] GET /users/stats/daily:", error);
    res.status(500).json({ success: false, message: "Lỗi lấy dữ liệu biểu đồ" });
  }
});

// Danh sách người dùng (tìm theo email / tên, lọc theo trạng thái)
router.get("/", async (req: AuthRequest, res: Response) => {
  try {
    const q = String(req.query.q ?? "").trim();
    const statusRaw = String(req.query.status ?? "").toUpperCase();
    const status = (USER_STATUSES as readonly string[]).includes(statusRaw)
      ? statusRaw
      : undefined;
    const page = Math.max(1, Math.floor(Number(req.query.page) || 1));
    const pageSize = Math.min(
      100,
      Math.max(1, Math.floor(Number(req.query.pageSize) || 20)),
    );

    const where = {
      ...ONLY_USERS,
      ...(status ? { status } : {}),
      ...(q
        ? {
            OR: [
              { email: { contains: q, mode: "insensitive" as const } },
              {
                profile: {
                  fullName: { contains: q, mode: "insensitive" as const },
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          email: true,
          phone: true,
          isVerified: true,
          status: true,
          hasCompletedOnboarding: true,
          createdAt: true,
          profile: { select: { fullName: true, avatarUrl: true } },
          socialAccounts: { select: { provider: true } },
        },
      }),
      prisma.user.count({ where }),
    ]);

    res.json({ success: true, data: { items, total, page, pageSize } });
  } catch (error) {
    console.error("[Admin] GET /users:", error);
    res
      .status(500)
      .json({ success: false, message: "Lỗi lấy danh sách người dùng" });
  }
});


// Khoá / mở khoá tài khoản (chỉ người dùng thường, không đụng tới tài khoản admin)
router.patch("/:id/status", async (req: AuthRequest, res: Response) => {
  try {
    const status = String(req.body?.status ?? "").toUpperCase();
    if (!(USER_STATUSES as readonly string[]).includes(status)) {
      res.status(400).json({
        success: false,
        message: "Trạng thái phải là ACTIVE hoặc LOCKED",
      });
      return;
    }

    const id = String(req.params.id);
    const user = await prisma.user.findFirst({
      where: { id, ...ONLY_USERS },
      select: { id: true, email: true },
    });
    if (!user) {
      res
        .status(404)
        .json({ success: false, message: "Không tìm thấy người dùng" });
      return;
    }
    if (status === "ACTIVE") {
      await clearLoginAttempts(user.email);
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { status },
    });
    res.json({ success: true, data: { id, status } });
  } catch (error) {
    console.error("[Admin] PATCH /users/:id/status:", error);
    res
      .status(500)
      .json({ success: false, message: "Không cập nhật được trạng thái" });
  }
});

export default router;