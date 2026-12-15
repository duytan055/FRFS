import { prisma } from "../config/db";
import { redis } from "../config/redis";

export const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const CLEANUP_LOCK_KEY = "food:notifications:cleanup:30d";
const CLEANUP_LOCK_TTL_SECONDS = 3600; // 1 giờ dọn tối đa 1 lần
const UNREAD_CACHE_TTL_SECONDS = 300; // 5 phút

export function getThirtyDaysCutoffDate(): Date {
  return new Date(Date.now() - THIRTY_DAYS_MS);
}

function getUnreadCacheKey(userId: string): string {
  return `food:notif:unread:${userId}`;
}

/**
 * Xóa các thông báo cũ hơn 30 ngày trong PostgreSQL.
 * Dùng Redis lock (NX + EX) để tránh nhiều request chạy deleteMany cùng lúc.
 */
export async function cleanupExpiredNotifications(
  force = false,
): Promise<number> {
  try {
    if (!force) {
      const acquired = await redis.set(
        CLEANUP_LOCK_KEY,
        "1",
        "EX",
        CLEANUP_LOCK_TTL_SECONDS,
        "NX",
      );
      if (!acquired) {
        return 0;
      }
    }

    const cutoffDate = getThirtyDaysCutoffDate();
    const deleted = await prisma.notification.deleteMany({
      where: {
        createdAt: {
          lt: cutoffDate,
        },
      },
    });

    if (deleted.count > 0) {
      console.log(
        `[FoodService] Đã dọn ${deleted.count} thông báo cũ hơn 30 ngày.`,
      );
    }

    return deleted.count;
  } catch (err) {
    console.warn("[FoodService] Lỗi khi chạy dọn thông báo quá 30 ngày:", err);
    return 0;
  }
}

export async function getCachedUnreadCount(
  userId: string,
): Promise<number | null> {
  try {
    const raw = await redis.get(getUnreadCacheKey(userId));
    if (raw === null) return null;
    const num = Number(raw);
    return Number.isInteger(num) && num >= 0 ? num : null;
  } catch {
    return null;
  }
}

export async function setCachedUnreadCount(
  userId: string,
  count: number,
): Promise<void> {
  try {
    await redis.set(
      getUnreadCacheKey(userId),
      String(Math.max(0, count)),
      "EX",
      UNREAD_CACHE_TTL_SECONDS,
    );
  } catch {
    // Bỏ qua nếu Redis lỗi tạm thời
  }
}

export async function invalidateUnreadCountCache(
  userId: string,
): Promise<void> {
  try {
    await redis.del(getUnreadCacheKey(userId));
  } catch {
    // Bỏ qua nếu Redis lỗi tạm thời
  }
}
