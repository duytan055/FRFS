import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { AccountLockedError, handleAccountLocked } from "./api";

const GATEWAY_PORT = "3000";

function resolveApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, "");
  }

  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any)?.expoGoConfig?.debuggerHost ||
    (Constants as any)?.manifest2?.extra?.expoGo?.debuggerHost;

  if (hostUri) {
    const host = hostUri.split(":")[0]?.trim();
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      return `http://${host}:${GATEWAY_PORT}/api/v1`;
    }
  }

  if (Platform.OS === "android") {
    return `http://10.0.2.2:${GATEWAY_PORT}/api/v1`;
  }

  return `http://localhost:${GATEWAY_PORT}/api/v1`;
}

export const API_BASE_URL = resolveApiBaseUrl();

export interface FoodPostPayload {
  name: string;
  category?: string;
  caption?: string;
  imageUrl?: string;
  imageUrls?: string[];
  latitude: number;
  longitude: number;
  address?: string;
  authorName?: string;
  price?: number;
  rating?: number;
}

export interface FoodPostItem {
  id: string;
  userId: string;
  name: string;
  category?: string | null;
  caption?: string | null;
  imageUrl: string;
  imageUrls?: string[];
  latitude: number;
  longitude: number;
  address: string;
  authorName?: string | null;
  price?: number | null;
  rating?: number | null;
  avgRating?: number;
  reviewCount?: number;
  moderationStatus?: ModerationStatus;
  moderationNote?: string | null;
  createdAt: string;
}

export type ModerationStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface NotificationItem {
  id: string;
  recipientUserId: string;
  actorUserId: string;
  actorName?: string | null;
  postId: string;
  postName: string;
  reviewId?: string | null;
  type: "REVIEW_RATING" | "REVIEW_COMMENT" | "REVIEW_REPLY" | string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsResponse {
  notifications: NotificationItem[];
  unreadCount: number;
}

export interface PostReviewItem {
  id: string;
  postId: string;
  userId: string;
  authorName?: string | null;
  rating?: number | null;
  comment?: string | null;
  imageUrl?: string | null;
  parentId?: string | null;
  likeCount?: number;
  likedByMe?: boolean;
  moderationStatus?: ModerationStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface PostReviewsResponse {
  reviews: PostReviewItem[];
  reviewCount: number;
  avgRating: number;
}

export interface PostReviewLikeResult {
  reviewId: string;
  likeCount: number;
  likedByMe: boolean;
}

export interface UpsertPostReviewPayload {
  rating?: number | null;
  comment?: string | null;
  imageUrl?: string | null;
  authorName?: string | null;
  parentId?: string | null;
}

export interface RankedFoodPostItem extends FoodPostItem {
  reviewCount: number;
  avgRating: number;
  bayesScore: number;
}

export interface PostImageSource {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
}

export class PostImageValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PostImageValidationError";
  }
}

const MAX_POST_IMAGE_SIZE = 25 * 1024 * 1024;
const IMAGE_UPLOAD_RETRY_MESSAGE =
  "Không thể tải ảnh lên lúc này. Vui lòng kiểm tra kết nối mạng và thử lại.";

export function validatePostImage(image: PostImageSource): void {
  if (!image.uri?.trim()) {
    throw new PostImageValidationError("Vui lòng chọn ảnh hợp lệ.");
  }

  if (
    typeof image.fileSize === "number" &&
    Number.isFinite(image.fileSize) &&
    image.fileSize > MAX_POST_IMAGE_SIZE
  ) {
    throw new PostImageValidationError(
      "Ảnh không được lớn hơn 25 MB. Vui lòng chọn ảnh khác.",
    );
  }

  const rawMimeType = image.mimeType?.toLowerCase().split(";")[0].trim();
  const mimeType = rawMimeType === "image/jpg" ? "image/jpeg" : rawMimeType;
  const fileName =
    image.fileName || image.uri.split("/").pop()?.split("?")[0] || "";
  const extension = fileName.includes(".")
    ? fileName.split(".").pop()?.toLowerCase()
    : "";
  const mimeByExtension: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
  };
  const resolvedMimeType = mimeType || mimeByExtension[extension || ""];

  if (
    !resolvedMimeType ||
    !Object.values(mimeByExtension).includes(resolvedMimeType) ||
    (extension && mimeByExtension[extension] !== resolvedMimeType)
  ) {
    throw new PostImageValidationError("Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.");
  }
}

async function createRequestError(
  payload: unknown,
  fallback: string,
): Promise<Error> {
  const data = payload as { code?: unknown; message?: unknown } | null;
  const message =
    typeof data?.message === "string" ? data.message : fallback;
  if (data?.code === "ACCOUNT_LOCKED") {
    await handleAccountLocked(message);
    return new AccountLockedError(message);
  }
  return new Error(message);
}

async function createFriendlyRequestError(
  payload: unknown,
  fallback: string,
): Promise<Error> {
  const data = payload as { code?: unknown } | null;
  if (data?.code === "ACCOUNT_LOCKED") {
    return createRequestError(payload, fallback);
  }
  return new Error(fallback);
}

async function getToken(explicitToken?: string): Promise<string> {
  if (explicitToken && explicitToken.trim()) {
    return explicitToken.trim();
  }
  const saved = await AsyncStorage.getItem("accessToken");
  return saved?.trim() || "";
}

function normalizeFileUri(uri: string): string {
  const trimmed = uri.trim();
  if (
    trimmed.startsWith("file://") ||
    trimmed.startsWith("content://") ||
    trimmed.startsWith("ph://") ||
    trimmed.startsWith("assets-library://")
  ) {
    return trimmed;
  }
  return `file://${trimmed.replace(/^\/+/, "")}`;
}

function inferMimeType(image: PostImageSource): {
  cleanName: string;
  mimeType: string;
} {
  const fileName =
    image.fileName || image.uri.split("/").pop()?.split("?")[0] || "food";
  const rawExt = fileName.includes(".")
    ? fileName.split(".").pop()?.toLowerCase() || ""
    : "";
  const rawMimeType = image.mimeType?.toLowerCase().split(";")[0].trim();
  const mimeType = rawMimeType === "image/jpg" ? "image/jpeg" : rawMimeType;

  const formats = {
    "image/jpeg": { extension: "jpg", mimeType: "image/jpeg" },
    "image/png": { extension: "png", mimeType: "image/png" },
    "image/webp": { extension: "webp", mimeType: "image/webp" },
  } as const;
  const mimeFromExtension =
    rawExt === "png"
      ? "image/png"
      : rawExt === "webp"
        ? "image/webp"
        : rawExt === "jpg" || rawExt === "jpeg"
          ? "image/jpeg"
          : null;
  const format =
    formats[(mimeType || mimeFromExtension) as keyof typeof formats];
  const baseName = fileName.replace(/\.[^.]+$/, "") || "food";

  return {
    cleanName: `${baseName}.${format.extension}`,
    mimeType: format.mimeType,
  };
}

export async function fetchNotifications(
  explicitToken?: string,
): Promise<NotificationsResponse> {
  const token = await getToken(explicitToken);
  if (!token) {
    throw new Error(
      "Vui lòng đăng nhập để tiếp tục.",
    );
  }

  const res = await fetch(`${API_BASE_URL}/notifications`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    throw await createRequestError(
      json,
      "Không tải được danh sách thông báo.",
    );
  }

  const data = json?.data || {};
  return {
    notifications: (data.notifications || []) as NotificationItem[],
    unreadCount: Number(data.unreadCount ?? 0),
  };
}

export async function markNotificationRead(
  notificationId: string,
  explicitToken?: string,
): Promise<boolean> {
  const cleanId = notificationId.trim();
  if (!cleanId) return false;

  const token = await getToken(explicitToken);
  if (!token) return false;

  try {
    const response = await fetch(
      `${API_BASE_URL}/notifications/${encodeURIComponent(cleanId)}/read`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      },
    );
    const json = await response.json().catch(() => ({}));
    if (!response.ok || json?.success === false) {
      if (json?.code === "ACCOUNT_LOCKED") {
        await handleAccountLocked(json.message);
        return true;
      }
    }
  } catch (error) {
    if (error instanceof AccountLockedError) {
      throw error;
    }
  }
  return false;
}

export async function markAllNotificationsRead(
  explicitToken?: string,
): Promise<boolean> {
  const token = await getToken(explicitToken);
  if (!token) return false;

  try {
    const response = await fetch(`${API_BASE_URL}/notifications/read-all`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
    const json = await response.json().catch(() => ({}));
    if (!response.ok || json?.success === false) {
      if (json?.code === "ACCOUNT_LOCKED") {
        await handleAccountLocked(json.message);
        return true;
      }
    }
    return false;
  } catch (error) {
    if (error instanceof AccountLockedError) throw error;
  }
  return false;
}

export async function uploadPostImage(
  image: PostImageSource,
  explicitToken?: string,
): Promise<string> {
  validatePostImage(image);

  const token = await getToken(explicitToken);
  const normalizedUri = normalizeFileUri(image.uri);
  const { cleanName, mimeType } = inferMimeType(image);

  const formData = new FormData();
  const rnFilePart = {
    uri: normalizedUri,
    name: cleanName,
    type: mimeType,
  };
  formData.append("image", rnFilePart as any);

  const uploadUrl = `${API_BASE_URL}/media/upload`;

  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", uploadUrl);

    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }

    xhr.onload = async () => {
      let parsed: any = null;
      try {
        parsed = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        parsed = null;
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        const imageUrl =
          parsed?.imageUrl || parsed?.data?.imageUrl || parsed?.url;
        if (imageUrl) {
          resolve(String(imageUrl));
          return;
        }
        reject(new Error(IMAGE_UPLOAD_RETRY_MESSAGE));
        return;
      }

      if (parsed?.code === "ACCOUNT_LOCKED") {
        reject(await createRequestError(parsed, IMAGE_UPLOAD_RETRY_MESSAGE));
        return;
      }
      reject(new Error(IMAGE_UPLOAD_RETRY_MESSAGE));
    };

    xhr.onerror = () => reject(new Error(IMAGE_UPLOAD_RETRY_MESSAGE));
    xhr.ontimeout = () => reject(new Error(IMAGE_UPLOAD_RETRY_MESSAGE));
    xhr.onabort = () => reject(new Error(IMAGE_UPLOAD_RETRY_MESSAGE));
    xhr.timeout = 60000;

    xhr.send(formData as any);
  });
}

export async function deleteUploadedPostImage(imageUrl: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/media`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageUrl }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    throw new Error(json?.message || "Không thể xóa ảnh đã tải lên.");
  }
}

export async function createFoodPost(
  payload: FoodPostPayload,
  explicitToken?: string,
): Promise<FoodPostItem> {
  const token = await getToken(explicitToken);
  if (!token) {
    throw new Error(
      "Vui lòng đăng nhập để tiếp tục.",
    );
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/posts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      "Không thể kết nối để đăng món ăn. Vui lòng kiểm tra mạng và thử lại.",
    );
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) {
    throw await createFriendlyRequestError(
      json,
      "Không thể đăng món ăn lúc này. Vui lòng thử lại.",
    );
  }
  return json.data as FoodPostItem;
}

export async function fetchMyPosts(
  explicitToken?: string,
): Promise<FoodPostItem[]> {
  const token = await getToken(explicitToken);
  if (!token) {
    throw new Error(
      "Vui lòng đăng nhập để tiếp tục.",
    );
  }

  const res = await fetch(`${API_BASE_URL}/posts/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw await createRequestError(json, "Không tải được bài đăng cá nhân");
  }
  return (json.data || []) as FoodPostItem[];
}

export async function fetchAllFoodPosts(): Promise<FoodPostItem[]> {
  const res = await fetch(`${API_BASE_URL}/posts`);
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    throw new Error(json?.message || "Không tải được danh sách món ăn.");
  }
  return (json.data || []) as FoodPostItem[];
}

export async function fetchFoodPostById(
  postId: string,
): Promise<FoodPostItem | null> {
  const cleanId = postId.trim();
  if (!cleanId) return null;

  const res = await fetch(
    `${API_BASE_URL}/posts/${encodeURIComponent(cleanId)}`,
  );

  if (res.ok) {
    const json = await res.json().catch(() => ({}));
    const directItem =
      json?.data && typeof json.data === "object"
        ? json.data
        : json && typeof json === "object" && "id" in json
          ? json
          : null;
    if (directItem) {
      return directItem as FoodPostItem;
    }
  }

  if (res.status !== 404 && !res.ok) {
    const errJson = await res.json().catch(() => ({}));
    throw new Error(errJson?.message || "Không tải được thông tin bài đăng.");
  }

  const allPosts = await fetchAllFoodPosts().catch(() => []);
  return (
    allPosts.find((item) => {
      const candidateId = String(
        item?.id || (item as { _id?: string })?._id || "",
      ).trim();
      return candidateId === cleanId;
    }) || null
  );
}

export async function deleteFoodPost(
  postId: string,
  explicitToken?: string,
): Promise<void> {
  const cleanId = postId.trim();
  if (!cleanId) {
    throw new Error("Thiếu mã bài đăng hợp lệ.");
  }

  const token = await getToken(explicitToken);
  if (!token) {
    throw new Error(
      "Vui lòng đăng nhập để tiếp tục.",
    );
  }

  const res = await fetch(
    `${API_BASE_URL}/posts/${encodeURIComponent(cleanId)}`,
    {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    },
  );

  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    throw await createRequestError(json, "Xóa bài đăng thất bại");
  }
}

export async function fetchPostReviews(
  postId: string,
): Promise<PostReviewsResponse> {
  const cleanId = postId.trim();
  if (!cleanId) {
    throw new Error("Thiếu mã bài đăng hợp lệ.");
  }

  // Gửi kèm token (nếu có) để thấy cả đánh giá đang chờ duyệt của chính mình
  const token = await getToken();
  const res = await fetch(
    `${API_BASE_URL}/posts/${encodeURIComponent(cleanId)}/reviews`,
    token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
  );
  const json = await res.json().catch(() => ({}));

  if (!res.ok || json?.success === false) {
    throw await createRequestError(
      json,
      "Không tải được danh sách đánh giá.",
    );
  }

  const data = json?.data || {};
  return {
    reviews: (data.reviews || []) as PostReviewItem[],
    reviewCount: Number(data.reviewCount ?? 0),
    avgRating: Number(data.avgRating ?? 0),
  };
}

export async function togglePostReviewLike(
  postId: string,
  reviewId: string,
  explicitToken?: string,
): Promise<PostReviewLikeResult> {
  const cleanPostId = postId.trim();
  const cleanReviewId = reviewId.trim();
  if (!cleanPostId || !cleanReviewId) {
    throw new Error("Thiếu mã bài đăng hoặc mã đánh giá.");
  }

  const token = await getToken(explicitToken);
  if (!token) {
    throw new Error("Vui lòng đăng nhập để thích bình luận.");
  }

  const res = await fetch(
    `${API_BASE_URL}/posts/${encodeURIComponent(cleanPostId)}/reviews/${encodeURIComponent(cleanReviewId)}/like`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    },
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    throw await createRequestError(json, "Không thể cập nhật lượt thích.");
  }

  const data = json?.data || {};
  return {
    reviewId: String(data.reviewId || cleanReviewId),
    likeCount: Number(data.likeCount ?? 0),
    likedByMe: Boolean(data.likedByMe),
  };
}

export async function upsertPostReview(
  postId: string,
  payload: UpsertPostReviewPayload,
  explicitToken?: string,
): Promise<PostReviewItem> {
  const cleanId = postId.trim();
  if (!cleanId) {
    throw new Error("Thiếu mã bài đăng hợp lệ.");
  }

  const token = await getToken(explicitToken);
  if (!token) {
    throw new Error(
      "Vui lòng đăng nhập để tiếp tục.",
    );
  }

  let res: Response;
  try {
    res = await fetch(
      `${API_BASE_URL}/posts/${encodeURIComponent(cleanId)}/reviews`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      },
    );
  } catch {
    throw new Error(
      "Không thể kết nối để gửi đánh giá. Vui lòng kiểm tra mạng và thử lại.",
    );
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    throw await createFriendlyRequestError(
      json,
      "Không thể gửi đánh giá lúc này. Vui lòng thử lại.",
    );
  }

  return json.data as PostReviewItem;
}

export async function deletePostReview(
  postId: string,
  reviewId: string,
  explicitToken?: string,
): Promise<void> {
  const cleanPostId = postId.trim();
  const cleanReviewId = reviewId.trim();
  if (!cleanPostId || !cleanReviewId) {
    throw new Error("Thiếu mã bài đăng hoặc mã đánh giá.");
  }

  const token = await getToken(explicitToken);
  if (!token) {
    throw new Error(
      "Vui lòng đăng nhập để tiếp tục.",
    );
  }

  const res = await fetch(
    `${API_BASE_URL}/posts/${encodeURIComponent(cleanPostId)}/reviews/${encodeURIComponent(cleanReviewId)}`,
    {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    },
  );

  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    throw await createRequestError(json, "Xóa đánh giá thất bại.");
  }
}

export async function fetchRankedFoodPosts(
  minReviewsWeight?: number,
): Promise<RankedFoodPostItem[]> {
  const query =
    typeof minReviewsWeight === "number" && minReviewsWeight >= 1
      ? `?m=${Math.floor(minReviewsWeight)}`
      : "";

  const res = await fetch(`${API_BASE_URL}/posts/rankings${query}`);
  const json = await res.json().catch(() => ({}));

  if (!res.ok || json?.success === false) {
    throw new Error(json?.message || "Không tải được bảng xếp hạng món ăn.");
  }

  return (json.data || []) as RankedFoodPostItem[];
}
