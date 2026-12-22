import React, { useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  type TextInputInstance,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons, FontAwesome } from "@expo/vector-icons";
import AuthHeader from "../../src/components/auth/AuthHeader";
import { authApi } from "../../src/services/auth.service";
import { signInWithGoogle } from "../../src/services/socialAuth.service";
import { isAccountLockedError } from "../../src/services/api";
import {
  EMAIL_MAX_LENGTH,
  EMAIL_MIN_LENGTH,
  getPasswordLengthError,
  isValidEmail,
  PASSWORD_MAX_LENGTH,
} from "../../src/utils/authValidation";

const MAX_PASSWORD_ATTEMPTS = 5;

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<"google" | null>(null);
  const [hasFailedPassword, setHasFailedPassword] = useState(false);
  const [attemptsRemaining, setAttemptsRemaining] =
    useState(MAX_PASSWORD_ATTEMPTS);

  const isBusy = loading || socialLoading !== null;

  const handleLogin = async () => {
    const normalizedEmail = email.trim();
    if (!normalizedEmail || !password) {
      Alert.alert(
        "Thông báo",
        "Vui lòng nhập đầy đủ thông tin đăng nhập",
        [
          {
            text: "OK",
            onPress: () =>
              setTimeout(
                () =>
                  (normalizedEmail ? passwordRef : emailRef).current?.focus(),
                100,
              ),
          },
        ],
      );
      return;
    }
    if (
      normalizedEmail.length < EMAIL_MIN_LENGTH ||
      normalizedEmail.length > EMAIL_MAX_LENGTH ||
      !isValidEmail(normalizedEmail)
    ) {
      Alert.alert(
        "Thông báo",
        `Vui lòng nhập địa chỉ email hợp lệ (từ ${EMAIL_MIN_LENGTH} đến ${EMAIL_MAX_LENGTH} ký tự).`,
        [
        {
          text: "OK",
          onPress: () => setTimeout(() => emailRef.current?.focus(), 100),
        },
        ],
      );
      return;
    }
    const passwordError = getPasswordLengthError(password);
    if (passwordError) {
      Alert.alert("Thông báo", passwordError, [
        {
          text: "OK",
          onPress: () => setTimeout(() => passwordRef.current?.focus(), 100),
        },
      ]);
      return;
    }

    try {
      setLoading(true);
      const res = await authApi.login(normalizedEmail, password);
      const payload = res?.data ?? res;

      if (payload?.requiresVerification) {
        Alert.alert(
          "Tài khoản chưa xác thực",
          payload?.message ||
            "Vui lòng nhập mã OTP kích hoạt đã được gửi về email của bạn.",
        );
        router.push({
          pathname: "/(auth)/otp",
          params: {
            email: payload?.email || normalizedEmail,
            purpose: "REGISTER",
          },
        });
        return;
      }

      if (payload?.requires2FA) {
        Alert.alert(
          "Xác thực hai bước (2FA)",
          payload?.message ||
            "Mã OTP xác thực đăng nhập đã được gửi về email của bạn.",
        );
        router.push({
          pathname: "/(auth)/otp",
          params: {
            email: payload?.email || normalizedEmail,
            purpose: "2FA",
          },
        });
        return;
      }

      // Có tài khoản hợp lệ -> chuyển thẳng vào trang chủ Home (app/(tabs)/index.tsx)
      router.replace("/(tabs)");
    } catch (error: any) {
      const code = error?.response?.data?.code;
      if (code === "INVALID_CREDENTIALS") {
        const remaining = Number(error.response?.data?.attemptsRemaining);
        setHasFailedPassword(true);
        setAttemptsRemaining(
          Number.isInteger(remaining)
            ? Math.max(0, Math.min(MAX_PASSWORD_ATTEMPTS, remaining))
            : MAX_PASSWORD_ATTEMPTS,
        );
        Alert.alert("Đăng nhập thất bại", "Mật khẩu không chính xác.");
        return;
      }
      if (code === "ACCOUNT_LOCKED") {
        setHasFailedPassword(true);
        setAttemptsRemaining(0);
      }
      if (isAccountLockedError(error)) return;
      const serverMsg =
        error?.response?.data?.message || error?.response?.data?.error;

      if (error?.response) {
        Alert.alert(
          "Đăng nhập thất bại",
          serverMsg || "Tài khoản không tồn tại hoặc mật khẩu không chính xác.",
        );
      } else {
        Alert.alert(
          "Lỗi kết nối",
          "Không thể kết nối tới máy chủ. Kiểm tra lại cấu hình API và trạng thái auth-service.",
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setSocialLoading("google");
      const result = await signInWithGoogle("login");
      if (result?.user?.hasCompletedOnboarding === false) {
        router.replace("/(auth)/onboarding");
      } else {
        router.replace("/(tabs)");
      }
    } catch (error: any) {
      if (isAccountLockedError(error)) return;
      const msg = error?.message || "";
      if (msg.includes("hủy")) {
        return;
      }

      if (error?.response?.data?.code === "GOOGLE_NOT_REGISTERED") {
        Alert.alert(
          "Tài khoản chưa đăng ký",
          "Tài khoản Google này chưa được đăng ký. Bạn có muốn đăng ký ngay không?",
          [
            { text: "Huỷ", style: "cancel" },
            {
              text: "Đăng ký",
              onPress: () => router.push("/(auth)/register"),
            },
          ],
        );
        return;
      }

      const serverMsg =
        error?.response?.data?.message || error?.response?.data?.error;
      Alert.alert(
        "Đăng nhập Google thất bại",
        serverMsg || msg || "Không thể đăng nhập bằng Google.",
      );
    } finally {
      setSocialLoading(null);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <AuthHeader />

        <Text style={styles.title}>Đăng Nhập</Text>

        <View style={styles.form}>
          <TextInput
            style={styles.input}
            ref={emailRef}
            placeholder="Email"
            placeholderTextColor="#999"
            keyboardType="email-address"
            autoCapitalize="none"
            maxLength={EMAIL_MAX_LENGTH}
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              setHasFailedPassword(false);
              setAttemptsRemaining(MAX_PASSWORD_ATTEMPTS);
            }}
            editable={!isBusy}
          />

          <View style={styles.passBox}>
            <TextInput
              ref={passwordRef}
              style={styles.passInput}
              placeholder="Mật khẩu (8–100 ký tự)"
              placeholderTextColor="#999"
              secureTextEntry={!showPass}
              maxLength={PASSWORD_MAX_LENGTH}
              value={password}
              onChangeText={setPassword}
              editable={!isBusy}
            />
            <TouchableOpacity
              onPress={() => setShowPass(!showPass)}
              disabled={isBusy}
            >
              <Ionicons
                name={showPass ? "eye-off" : "eye"}
                size={20}
                color="#1A1A1A"
              />
            </TouchableOpacity>
          </View>
          {hasFailedPassword && (
            <Text style={styles.loginAttemptHint}>
              {attemptsRemaining > 0
                ? `Còn ${attemptsRemaining}/${MAX_PASSWORD_ATTEMPTS} lượt nhập sai mật khẩu trước khi tài khoản bị khóa.`
                : "Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên để mở khóa."}
            </Text>
          )}

          <View style={styles.optionRow}>
            <TouchableOpacity
              style={styles.rememberRow}
              onPress={() => setRemember(!remember)}
              disabled={isBusy}
            >
              <Ionicons
                name={remember ? "checkbox" : "square-outline"}
                size={16}
                color={remember ? "#198762" : "#B0B0B0"}
              />
              <Text style={styles.rememberText}>Nhớ mật khẩu</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push("./forgot-password")}
              disabled={isBusy}
            >
              <Text style={styles.forgotText}>Quên mật khẩu ?</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.blackBtn, isBusy && { opacity: 0.7 }]}
            onPress={handleLogin}
            disabled={isBusy}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.blackBtnText}>Đăng nhập</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.dividerWrap}>
          <View style={styles.line} />
          <Text style={styles.orLabel}>HOẶC</Text>
          <View style={styles.line} />
        </View>

        <View style={styles.socialRow}>
          <TouchableOpacity
            style={[styles.ggCircle, isBusy && { opacity: 0.7 }]}
            onPress={handleGoogleLogin}
            disabled={isBusy}
            activeOpacity={0.85}
          >
            {socialLoading === "google" ? (
              <ActivityIndicator color="#DB4437" size="small" />
            ) : (
              <FontAwesome name="google" size={24} color="#DB4437" />
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Bạn chưa có tài khoản ? </Text>
          <TouchableOpacity
            onPress={() => router.push("/(auth)/register")}
            disabled={isBusy}
          >
            <Text style={styles.footerLink}>Đăng ký tại đây</Text>
          </TouchableOpacity>
        </View>

        {/* Điều khoản đã được chấp nhận lúc đăng ký; ở đây chỉ nhắc lại */}
        <Text style={styles.termsNote}>
          Bằng việc đăng nhập, bạn đồng ý với{" "}
          <Text
            style={styles.termsLink}
            onPress={() =>
              router.push({ pathname: "/legal", params: { tab: "terms" } } as any)
            }
          >
            Điều khoản dịch vụ
          </Text>{" "}
          và{" "}
          <Text
            style={styles.termsLink}
            onPress={() =>
              router.push({ pathname: "/legal", params: { tab: "privacy" } } as any)
            }
          >
            Chính sách quyền riêng tư
          </Text>{" "}
          của
          FRFS.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF7EE" },
  scroll: { flexGrow: 1, paddingBottom: 32 },
  termsNote: {
    fontSize: 12,
    lineHeight: 18,
    color: "#777",
    textAlign: "center",
    paddingHorizontal: 40,
    marginTop: 18,
  },
  termsLink: { color: "#198762", fontWeight: "600" },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "#1A1A1A",
    textAlign: "center",
    marginVertical: 18,
  },
  form: { paddingHorizontal: 32 },
  input: {
    backgroundColor: "#ECE9E1",
    borderWidth: 1,
    borderColor: "#DCD8CE",
    borderRadius: 6,
    height: 46,
    paddingHorizontal: 14,
    fontSize: 14,
    color: "#1A1A1A",
    marginBottom: 14,
  },
  passBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ECE9E1",
    borderWidth: 1,
    borderColor: "#DCD8CE",
    borderRadius: 6,
    height: 46,
    paddingHorizontal: 14,
  },
  passInput: { flex: 1, fontSize: 14, color: "#1A1A1A" },
  loginAttemptHint: {
    fontSize: 11,
    color: "#C62828",
    marginTop: 6,
  },
  optionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    marginBottom: 22,
  },
  rememberRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  rememberText: { fontSize: 12, color: "#888" },
  forgotText: { fontSize: 12, color: "#2E7D67", fontWeight: "600" },
  blackBtn: {
    backgroundColor: "#111111",
    height: 42,
    borderRadius: 10,
    paddingHorizontal: 32,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
  },
  blackBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  dividerWrap: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 24,
  },
  line: { flex: 1, height: 1, backgroundColor: "#B8B5AC" },
  orLabel: {
    marginHorizontal: 12,
    fontSize: 12,
    fontWeight: "800",
    color: "#1A1A1A",
  },
  socialRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 36,
    marginBottom: 32,
  },
  ggCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E0DDD5",
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: "auto",
  },
  footerText: { fontSize: 12, color: "#888" },
  footerLink: {
    fontSize: 12,
    color: "#2E7D67",
    fontWeight: "700",
    textDecorationLine: "underline",
  },
});
