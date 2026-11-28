import AsyncStorage from "@react-native-async-storage/async-storage";
import { api } from "./api";

export interface UserProfile {
  id?: string;
  fullName: string;
  nickname?: string;
  email: string;
  phone?: string;
  dob?: string;
  gender?: "Nam" | "Nữ" | string;
  address?: string;
  avatarUrl?: string;
  hasCompletedOnboarding?: boolean;
}

const normalizeUser = (raw: any): UserProfile | null => {
  if (!raw) return null;
  const profile = raw.profile || {};
  return {
    id: raw.id || profile.userId,
    email: raw.email || "",
    phone: raw.phone || "",
    hasCompletedOnboarding: raw.hasCompletedOnboarding,
    fullName: profile.fullName || raw.fullName || "",
    nickname: profile.nickname || raw.nickname || "",
    gender: profile.gender || raw.gender || "Nam",
    dob: profile.dob || raw.dob || "",
    address: profile.address || raw.address || "",
    avatarUrl: profile.avatarUrl || raw.avatarUrl || "",
  };
};

export const authApi = {
  getStoredUser: async (): Promise<UserProfile | null> => {
    const raw = await AsyncStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  },

  saveStoredUser: async (partialUser: Partial<UserProfile>) => {
    const current = (await authApi.getStoredUser()) || {};
    const updated = { ...current, ...partialUser };
    await AsyncStorage.setItem("user", JSON.stringify(updated));
    return updated;
  },

  register: async (fullName: string, email: string, password: string) => {
    const res = await api.post("/auth/register", { fullName, email, password });
    await AsyncStorage.setItem(
      "user",
      JSON.stringify({ fullName, email, isVerified: false }),
    );
    return res.data?.data ?? res.data;
  },

  verifyOtp: async (
    email: string,
    code: string,
    purpose: "REGISTER" | "2FA" = "REGISTER",
  ) => {
    const res = await api.post("/auth/verify-otp", { email, code, purpose });
    const data = res.data?.data;
    if (data?.accessToken) {
      await AsyncStorage.setItem("accessToken", data.accessToken);
      const normalized = normalizeUser(data.user);
      if (normalized) {
        await AsyncStorage.setItem("user", JSON.stringify(normalized));
      }
    }
    return data;
  },

  login: async (email: string, password: string) => {
    const res = await api.post("/auth/login", { email, password });
    const data = res.data?.data;
    if (data?.accessToken) {
      await AsyncStorage.setItem("accessToken", data.accessToken);
      const normalized = normalizeUser(data.user);
      if (normalized) {
        await AsyncStorage.setItem("user", JSON.stringify(normalized));
      }
    }
    return data;
  },

  completeOnboarding: async (payload: {
    favoriteCategories: string[];
    tastePreferences: string[];
    preferredDistrict: string;
  }) => {
    const res = await api.post("/users/me/onboarding", payload);
    return res.data?.data;
  },

  getProfile: async () => {
    const res = await api.get("/users/me");
    const normalized = normalizeUser(res.data?.data);
    if (normalized) {
      await authApi.saveStoredUser(normalized);
    }
    return normalized;
  },

  updateProfile: async (payload: Partial<UserProfile>) => {
    const res = await api.patch("/users/me", payload);
    const normalized = normalizeUser(res.data?.data) || payload;
    return await authApi.saveStoredUser(normalized);
  },

  uploadAvatar: async (imageUri: string) => {
    const formData = new FormData();
    const filename = imageUri.split("/").pop() || "avatar.jpg";
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1]}` : "image/jpeg";

    formData.append("avatar", {
      uri: imageUri,
      name: filename,
      type,
    } as any);

    const res = await api.post("/users/me/avatar", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    const avatarUrl =
      res.data?.data?.avatarUrl || res.data?.data?.profile?.avatarUrl;
    if (avatarUrl) {
      await authApi.saveStoredUser({ avatarUrl });
    }
    return res.data?.data;
  },

  logout: async () => {
    await AsyncStorage.removeItem("accessToken");
    await AsyncStorage.removeItem("user");
  },
};
export const resendOtpApi = async (
  email: string,
  purpose: "REGISTER" | "2FA" = "REGISTER",
) => {
  const response = await api.post("/auth/resend-otp", {
    email: email.trim().toLowerCase(),
    purpose,
  });
  return response.data;
};
