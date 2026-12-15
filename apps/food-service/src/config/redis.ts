import Redis from "ioredis";

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

export const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: 2,
});

redis.on("connect", () => {
  console.log("[FoodService] ✅ Đã kết nối Redis");
});

redis.on("error", (err) => {
  console.error("[FoodService] ❌ Lỗi kết nối Redis:", err.message);
});
