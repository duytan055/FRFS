import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, resetAccountLockHandling } from "./api";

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
  twoFactorEnabled?: boolean;
}

const normalizeGenderToUi = (gender?: string): "Nam" | "Nữ" => {
  if (!gender) return "Nam";
  const lower = gender.trim().toLowerCase();
  if (["nữ", "nu", "female", "f"].includes(lower)) return "Nữ";
  return "Nam";
};

const normalizeUser = (raw: any): UserProfile | null => {
  if (!raw) return null;
  const source = raw.user || raw;
  const profile = source.profile || {};
  const rawGender = profile.gender || source.gender;

  return {
    id: source.id || profile.userId,
    email: source.email || "",
    phone: source.phone || "",
    hasCompletedOnboarding: source.hasCompletedOnboarding,
    twoFactorEnabled: source.twoFactorEnabled,
    fullName: profile.fullName || source.fullName || "",
    nickname: profile.nickname || source.nickname || "",
    gender: rawGender ? normalizeGenderToUi(rawGender) : "Nam",
    dob: profile.dob || source.dob || "",
    address: profile.address || source.address || "",
    avatarUrl: profile.avatarUrl || source.avatarUrl || "",
  };
};

export const authApi = {
  getStoredUser: async (): Promise<UserProfile | null> => {
    const raw = await AsyncStorage.getItem("user");
    if (!raw) return null;
    return normalizeUser(JSON.parse(raw));
  },

  saveStoredUser: async (partialUser: Partial<UserProfile>) => {
    const current = (await authApi.getStoredUser()) || ({} as UserProfile);
    const updated = normalizeUser({ ...current, ...partialUser }) || {
      ...current,
      ...partialUser,
    };
    await AsyncStorage.setItem("user", JSON.stringify(updated));
    return updated as UserProfile;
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
    const data = res.data?.data ?? res.data;
    if (data?.accessToken) {
      resetAccountLockHandling();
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
    const data = res.data?.data ?? res.data;
    if (data?.accessToken) {
      resetAccountLockHandling();
      await AsyncStorage.setItem("accessToken", data.accessToken);
      const normalized = normalizeUser(data.user);
      if (normalized) {
        await AsyncStorage.setItem("user", JSON.stringify(normalized));
      }
    }
    return data;
  },

  loginWithGoogle: async (
    idToken: string,
    mode: "login" | "register" = "register",
  ) => {
    const res = await api.post("/auth/google", { idToken, mode });
    const data = res.data?.data ?? res.data;
    if (data?.accessToken) {
      resetAccountLockHandling();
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
    await authApi.saveStoredUser({ hasCompletedOnboarding: true });
    return res.data?.data ?? res.data;
  },

  getProfile: async (): Promise<UserProfile | null> => {
    const res = await api.get("/users/me");
    const normalized = normalizeUser(res.data?.data ?? res.data);
    if (normalized) {
      await authApi.saveStoredUser(normalized);
    }
    return normalized;
  },

  updateProfile: async (
    payload: Partial<UserProfile>,
  ): Promise<UserProfile> => {
    const res = await api.patch("/users/me", payload);
    const serverData = res.data?.data ?? res.data;
    const normalized = normalizeUser(serverData);
    const merged = {
      ...payload,
      ...(normalized || {}),
      fullName: normalized?.fullName || payload.fullName || "",
      phone: normalized?.phone ?? payload.phone ?? "",
      email: normalized?.email || payload.email || "",
      gender: payload.gender || normalized?.gender || "Nam",
      avatarUrl: normalized?.avatarUrl || payload.avatarUrl || "",
    };
    return await authApi.saveStoredUser(merged);
  },

  uploadAvatar: async (imageUri: string) => {
    const formData = new FormData();
    const rawName = imageUri.split("/").pop() || "avatar.jpg";
    const extMatch = /\.(\w+)$/.exec(rawName);
    const ext = extMatch ? extMatch[1].toLowerCase() : "jpg";
    const mimeType =
      ext === "png"
        ? "image/png"
        : ext === "webp"
          ? "image/webp"
          : "image/jpeg";
    const safeExt =
      mimeType === "image/png"
        ? "png"
        : mimeType === "image/webp"
          ? "webp"
          : "jpg";
    const filename = rawName.includes(".")
      ? rawName.replace(/\.\w+$/, `.${safeExt}`)
      : `avatar.${safeExt}`;

    formData.append("avatar", {
      uri: imageUri,
      name: filename,
      type: mimeType,
    } as any);

    const res = await api.post("/users/me/avatar", formData);
    const avatarUrl =
      res.data?.data?.avatarUrl ||
      res.data?.data?.profile?.avatarUrl ||
      res.data?.avatarUrl;
    if (avatarUrl) {
      await authApi.saveStoredUser({ avatarUrl });
    }
    return res.data?.data ?? res.data;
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

export const forgotPasswordApi = {
  requestOtp: async (email: string) => {
    const res = await api.post("/auth/forgot-password/request-otp", {
      email: email.trim().toLowerCase(),
    });
    return res.data;
  },

  resendOtp: async (email: string) => {
    const res = await api.post("/auth/resend-otp", {
      email: email.trim().toLowerCase(),
      purpose: "FORGOT_PASSWORD",
    });
    return res.data;
  },

  verifyOtp: async (email: string, code: string) => {
    const res = await api.post("/auth/forgot-password/verify-otp", {
      email: email.trim().toLowerCase(),
      code: code.trim(),
    });
    return res.data;
  },

  resetPassword: async (resetToken: string, newPassword: string) => {
    const res = await api.post("/auth/forgot-password/reset", {
      resetToken,
      newPassword,
    });
    return res.data;
  },
};

export const profileAuthApi = {
  requestChangePasswordOtp: async () => {
    const res = await api.post("/auth/change-password/request-otp");
    return res.data;
  },

  confirmChangePassword: async (code: string, newPassword: string) => {
    const res = await api.post("/auth/change-password/confirm", {
      code: code.trim(),
      newPassword,
    });
    return res.data;
  },

  requestChangeEmailOtp: async (newEmail: string) => {
    const res = await api.post("/auth/change-email/request-otp", {
      newEmail: newEmail.trim().toLowerCase(),
    });
    return res.data;
  },

  confirmChangeEmail: async (newEmail: string, code: string) => {
    const res = await api.post("/auth/change-email/confirm", {
      newEmail: newEmail.trim().toLowerCase(),
      code: code.trim(),
    });
    return res.data;
  },
};
