import { Router, Response } from "express";
import { prisma } from "../config/db";
import { AuthRequest, verifyToken } from "../middlewares/auth.middleware";
import {
  cleanupExpiredNotifications,
  getCachedUnreadCount,
  getThirtyDaysCutoffDate,
  invalidateUnreadCountCache,
  setCachedUnreadCount,
} from "../utils/notificationRetention";

const router = Router();

router.get(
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

      await cleanupExpiredNotifications();

      const cutoffDate = getThirtyDaysCutoffDate();
      const cachedUnread = await getCachedUnreadCount(userId);

      const [items, dbUnreadCount] = await Promise.all([
        prisma.notification.findMany({
          where: {
            recipientUserId: userId,
            createdAt: { gte: cutoffDate },
          },
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
        cachedUnread !== null
          ? Promise.resolve(cachedUnread)
          : prisma.notification.count({
              where: {
                recipientUserId: userId,
                isRead: false,
                createdAt: { gte: cutoffDate },
              },
            }),
      ]);

      if (cachedUnread === null) {
        await setCachedUnreadCount(userId, dbUnreadCount);
      }

      res.json({
        success: true,
        data: {
          notifications: items,
          unreadCount: dbUnreadCount,
        },
      });
    } catch (error) {
      console.error("[FoodService] GET /notifications:", error);
      res
        .status(500)
        .json({ success: false, message: "Lỗi lấy danh sách thông báo" });
    }
  },
);

router.patch(
  "/:id/read",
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

      const id = String(req.params.id || "").trim();
      const existing = await prisma.notification.findUnique({ where: { id } });

      if (!existing) {
        res
          .status(404)
          .json({ success: false, message: "Không tìm thấy thông báo" });
        return;
      }

      if (existing.recipientUserId !== userId) {
        res.status(403).json({
          success: false,
          message: "Không có quyền thao tác thông báo của tài khoản khác",
        });
        return;
      }

      const updated = await prisma.notification.update({
        where: { id },
        data: { isRead: true },
      });

      await invalidateUnreadCountCache(userId);

      res.json({ success: true, data: updated });
    } catch (error) {
      console.error("[FoodService] PATCH /notifications/:id/read:", error);
      res
        .status(500)
        .json({ success: false, message: "Lỗi cập nhật trạng thái thông báo" });
    }
  },
);

router.patch(
  "/read-all",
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

      await prisma.notification.updateMany({
        where: { recipientUserId: userId, isRead: false },
        data: { isRead: true },
      });

      await invalidateUnreadCountCache(userId);

      res.json({
        success: true,
        message: "Đã đánh dấu tất cả thông báo là đã đọc",
      });
    } catch (error) {
      console.error("[FoodService] PATCH /notifications/read-all:", error);
      res.status(500).json({
        success: false,
        message: "Lỗi đánh dấu đã đọc tất cả thông báo",
      });
    }
  },
);

export default router;
