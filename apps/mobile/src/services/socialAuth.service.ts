import {
  GoogleSignin,
  isErrorWithCode,
  statusCodes,
} from "@react-native-google-signin/google-signin";
import { authApi } from "./auth.service";

let isGoogleConfigured = false;

const ensureGoogleConfigured = () => {
  if (isGoogleConfigured) return;

  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  if (!webClientId) {
    throw new Error(
      "Thiếu cấu hình EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID trong môi trường mobile",
    );
  }

  GoogleSignin.configure({
    webClientId,
    offlineAccess: false,
  });

  isGoogleConfigured = true;
};

export const signInWithGoogle = async (
  mode: "login" | "register" = "register",
) => {
  ensureGoogleConfigured();

  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Xoá phiên Google đã nhớ để lần nào cũng hiện bảng chọn tài khoản
    try {
      await GoogleSignin.signOut();
    } catch {
      // Chưa đăng nhập Google lần nào thì bỏ qua
    }
    const signInResult: any = await GoogleSignin.signIn();

    if (signInResult?.type === "cancelled") {
      throw new Error("Bạn đã hủy đăng nhập Google");
    }

    const idToken =
      signInResult?.data?.idToken ?? signInResult?.idToken ?? null;

    if (!idToken) {
      throw new Error(
        "Không lấy được Google idToken. Kiểm tra lại Web Client ID trên Google Cloud",
      );
    }

    return await authApi.loginWithGoogle(idToken, mode);
  } catch (error: any) {
    if (
      isErrorWithCode(error) &&
      error.code === statusCodes.SIGN_IN_CANCELLED
    ) {
      throw new Error("Bạn đã hủy đăng nhập Google");
    }
    throw error;
  }
};
