const MEDIA_SERVICE_URL = (
  process.env.MEDIA_SERVICE_URL || "http://localhost:3003"
).replace(/\/+$/, "");

// Xoá ảnh trên Cloudinary thông qua media-service. Lỗi chỉ ghi log, không chặn luồng chính.
export async function deleteImageFromMediaService(
  imageUrl?: string | null,
): Promise<void> {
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
