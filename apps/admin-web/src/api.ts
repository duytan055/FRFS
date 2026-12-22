// Gọi API qua api-gateway. Token admin lưu trong localStorage.
export const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:3000/api/v1"
).replace(/\/+$/, "");

const TOKEN_KEY = "frfs_admin_token";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token: string) =>
  localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

// Được App gán để tự đăng xuất khi token hết hạn / mất quyền
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const { method = "GET", body, auth = true } = options;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      `Không kết nối được tới máy chủ (${API_URL}). Backend đã chạy chưa?`,
      0,
    );
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    if (auth && (res.status === 401 || res.status === 403)) onUnauthorized?.();
    throw new ApiError(json?.message || `Lỗi ${res.status}`, res.status);
  }
  return (json?.data ?? json) as T;
}

// ---------- Kiểu dữ liệu ----------
export type ModerationStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface FoodPost {
  id: string;
  userId: string;
  authorName: string | null;
  name: string;
  category: string;
  caption: string | null;
  price: number | null;
  rating: number | null;
  imageUrl: string;
  imageUrls?: string[];
  latitude: number;
  longitude: number;
  address: string;
  moderationStatus: ModerationStatus;
  moderationNote: string | null;
  moderatedAt: string | null;
  createdAt: string;
  _count?: { reviews: number };
}

export interface Review {
  id: string;
  postId: string;
  userId: string;
  authorName: string | null;
  rating: number | null;
  comment: string | null;
  imageUrl: string | null;
  parentId: string | null;
  moderationStatus: ModerationStatus;
  moderationNote: string | null;
  createdAt: string;
  post?: { id: string; name: string; imageUrl: string };
}

export interface AdminUser {
  id: string;
  email: string;
  phone: string | null;
  isVerified: boolean;
  status: "ACTIVE" | "LOCKED";
  hasCompletedOnboarding: boolean;
  createdAt: string;
  profile: { fullName: string; avatarUrl: string | null } | null;
  socialAccounts: { provider: string }[];
}

export interface ContentStats {
  posts: Record<ModerationStatus | "total", number>;
  reviews: Record<ModerationStatus | "total", number>;
  postsLast7Days: number;
  reviewsLast7Days: number;
}

export interface UserStats {
  total: number;
  active: number;
  locked: number;
  newLast7Days: number;
}

export const STATUS_LABEL: Record<ModerationStatus, string> = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Từ chối",
};

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
