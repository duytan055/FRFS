import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Alert, Platform } from "react-native";
import { router } from "expo-router";

const API_PORT = process.env.EXPO_PUBLIC_API_PORT || "3001";
const API_PREFIX = "/api/v1";

const resolveBaseUrl = (): string => {
  if (process.env.EXPO_PUBLIC_API_URL?.trim()) {
    return process.env.EXPO_PUBLIC_API_URL.trim().replace(/\/+$/, "");
  }

  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any)?.manifest2?.extra?.expoGo?.debuggerHost;

  if (hostUri) {
    const host = hostUri.split(":")[0]?.trim();
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      return `http://${host}:${API_PORT}${API_PREFIX}`;
    }
  }

  if (Platform.OS === "android") {
    return `http://10.0.2.2:${API_PORT}${API_PREFIX}`;
  }

  return `http://localhost:${API_PORT}${API_PREFIX}`;
};

const BASE_URL = resolveBaseUrl();

if (__DEV__) {
  console.log("[API BASE_URL]:", BASE_URL);
}

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { "Content-Type": "application/json" },
  timeout: 30000,
});

export class AccountLockedError extends Error {
  readonly code = "ACCOUNT_LOCKED";

  constructor(message: string) {
    super(message);
    this.name = "AccountLockedError";
  }
}

export const isAccountLockedError = (error: unknown): boolean => {
  const candidate = error as {
    code?: unknown;
    response?: { data?: { code?: unknown } };
  } | null;
  return (
    candidate?.code === "ACCOUNT_LOCKED" ||
    candidate?.response?.data?.code === "ACCOUNT_LOCKED"
  );
};

let isHandlingAccountLock = false;

export const handleAccountLocked = async (message?: string): Promise<void> => {
  if (isHandlingAccountLock) return;
  isHandlingAccountLock = true;

  try {
    await AsyncStorage.multiRemove(["accessToken", "user"]);
  } catch (error) {
    console.error("Không thể xóa phiên đăng nhập đã bị khóa:", error);
  }

  router.replace("/(auth)/login");
  Alert.alert(
    "Tài khoản đã bị khóa",
    message || "Tài khoản của bạn đã bị khóa. Bạn đã được đăng xuất.",
    [
      {
        text: "OK",
        onPress: () => {
          isHandlingAccountLock = false;
        },
      },
    ],
    { cancelable: false },
  );
};

export const resetAccountLockHandling = (): void => {
  isHandlingAccountLock = false;
};

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem("accessToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (typeof FormData !== "undefined" && config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error?.response?.data?.code === "ACCOUNT_LOCKED") {
      await handleAccountLocked(error.response.data.message);
    }
    return Promise.reject(error);
  },
);
