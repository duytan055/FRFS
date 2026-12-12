import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Platform } from "react-native";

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
  imageUrl: string;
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
  latitude: number;
  longitude: number;
  address: string;
  authorName?: string | null;
  price?: number | null;
  rating?: number | null;
  createdAt: string;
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

function inferMimeType(fileName: string): {
  cleanName: string;
  mimeType: string;
} {
  const rawExt = fileName.includes(".")
    ? fileName.split(".").pop()?.toLowerCase() || ""
    : "";

  if (rawExt === "png") {
    return { cleanName: fileName, mimeType: "image/png" };
  }
  if (rawExt === "webp") {
    return { cleanName: fileName, mimeType: "image/webp" };
  }
  if (rawExt === "jpg" || rawExt === "jpeg") {
    return { cleanName: fileName, mimeType: "image/jpeg" };
  }

  return {
    cleanName: `${fileName || "food"}.jpg`,
    mimeType: "image/jpeg",
  };
}

export async function uploadPostImage(
  imageUri: string,
  explicitToken?: string,
): Promise<string> {
  if (!imageUri || !imageUri.trim()) {
    throw new Error("Đường dẫn ảnh không hợp lệ.");
  }

  const token = await getToken(explicitToken);
  const normalizedUri = normalizeFileUri(imageUri);
  const rawName =
    normalizedUri.split("/").pop()?.split("?")[0] || `food_${Date.now()}.jpg`;
  const { cleanName, mimeType } = inferMimeType(rawName);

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

    xhr.onload = () => {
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
        reject(new Error(parsed?.message || "Server không trả về imageUrl."));
        return;
      }

      reject(
        new Error(
          parsed?.message || `Tải ảnh lên thất bại (HTTP ${xhr.status}).`,
        ),
      );
    };

    xhr.onerror = () => {
      reject(
        new Error(
          `Không thể kết nối tới ${uploadUrl}. Kiểm tra api-gateway / media-service và địa chỉ mạng.`,
        ),
      );
    };

    xhr.send(formData as any);
  });
}

export async function createFoodPost(
  payload: FoodPostPayload,
  explicitToken?: string,
): Promise<FoodPostItem> {
  const token = await getToken(explicitToken);
  if (!token) {
    throw new Error(
      "Không tìm thấy accessToken trong AsyncStorage, hãy đăng nhập trước.",
    );
  }

  const res = await fetch(`${API_BASE_URL}/posts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Lưu bài đăng thất bại");
  }
  return json.data as FoodPostItem;
}

export async function fetchMyPosts(
  explicitToken?: string,
): Promise<FoodPostItem[]> {
  const token = await getToken(explicitToken);
  if (!token) {
    throw new Error(
      "Không tìm thấy accessToken trong AsyncStorage, hãy đăng nhập trước.",
    );
  }

  const res = await fetch(`${API_BASE_URL}/posts/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Không tải được bài đăng cá nhân");
  }
  return (json.data || []) as FoodPostItem[];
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
      "Không tìm thấy accessToken trong AsyncStorage, hãy đăng nhập trước.",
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
    throw new Error(json?.message || "Xóa bài đăng thất bại");
  }
}
