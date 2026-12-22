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

const PASSWORD_MIN_LENGTH = 8;
const HAS_UPPERCASE = /[A-Z]/;
const HAS_SPECIAL_CHAR = /[!@#$%^&*(),.?":{}|<>_\-+=/\\[\]~`]/;

const getPasswordFormatError = (value: string): string => {
  if (!value) return "";
  const missing: string[] = [];
  if (value.length < PASSWORD_MIN_LENGTH) missing.push("ít nhất 8 ký tự");
  if (!HAS_UPPERCASE.test(value)) missing.push("1 chữ viết hoa");
  if (!HAS_SPECIAL_CHAR.test(value)) missing.push("1 ký tự đặc biệt");

  if (missing.length === 0) return "";
  return `Mật khẩu cần có ${missing.join(", ")}.`;
};

export default function RegisterScreen() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const fullNameRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmPassRef = useRef<TextInputInstance>(null);
  const [passwordError, setPasswordError] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<"google" | null>(null);

  const isBusy = loading || socialLoading !== null;

  const handlePasswordChange = (text: string) => {
    setPassword(text);
    setPasswordError(getPasswordFormatError(text));
  };

  const handleRegister = async () => {
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      Alert.alert("Thông báo", "Vui lòng nhập họ tên.", [
        {
          text: "OK",
          onPress: () => setTimeout(() => fullNameRef.current?.focus(), 100),
        },
      ]);
      return;
    }
    if (trimmedEmail.length < 6 || trimmedEmail.length > 100) {
      Alert.alert(
        "Thông báo",
        "Vui lòng nhập email từ 6 đến 100 ký tự.",
        [
          {
            text: "OK",
            onPress: () => setTimeout(() => emailRef.current?.focus(), 100),
          },
        ],
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      Alert.alert("Thông báo", "Vui lòng nhập địa chỉ email hợp lệ.", [
        {
          text: "OK",
          onPress: () => setTimeout(() => emailRef.current?.focus(), 100),
        },
      ]);
      return;
    }
    if (!password) {
      Alert.alert("Thông báo", "Vui lòng nhập mật khẩu.", [
        {
          text: "OK",
          onPress: () => setTimeout(() => passwordRef.current?.focus(), 100),
        },
      ]);
      return;
    }
    if (!confirmPass) {
      Alert.alert("Thông báo", "Vui lòng xác nhận mật khẩu.", [
        {
          text: "OK",
          onPress: () => setTimeout(() => confirmPassRef.current?.focus(), 100),
        },
      ]);
      return;
    }

    const passErr = getPasswordFormatError(password);
    if (passErr) {
      setPasswordError(passErr);
      passwordRef.current?.focus();
      return;
    }

    if (password !== confirmPass) {
      Alert.alert("Thông báo", "Mật khẩu xác nhận không khớp.", [
        {
          text: "OK",
          onPress: () => setTimeout(() => confirmPassRef.current?.focus(), 100),
        },
      ]);
      return;
    }
    if (!agreeTerms || !agreePrivacy) {
      Alert.alert(
        "Thông báo",
        "Vui lòng chấp nhận điều khoản dịch vụ và chính sách quyền riêng tư.",
      );
      return;
    }

    try {
      setLoading(true);
      setPasswordError("");
      await authApi.register(trimmedName, trimmedEmail, password);
      Alert.alert("Thành công", "Mã OTP đã được gửi đến email của bạn.");
      router.push({
        pathname: "/(auth)/otp",
        params: { email: trimmedEmail, purpose: "REGISTER" },
      });
    } catch (error: any) {
      console.log("REGISTER ERR:", {
        url: `${error?.config?.baseURL || ""}${error?.config?.url || ""}`,
        status: error?.response?.status,
        data: error?.response?.data,
        message: error?.message,
      });
      const message =
        error?.response?.data?.message ||
        error?.message ||
        "Đăng ký thất bại, vui lòng thử lại.";
      Alert.alert("Lỗi đăng ký", message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
    if (!agreeTerms || !agreePrivacy) {
      Alert.alert(
        "Thông báo",
        "Vui lòng chấp nhận điều khoản dịch vụ và chính sách quyền riêng tư.",
      );
      return;
    }

    try {
      setSocialLoading("google");
      const result = await signInWithGoogle("register");
      if (result?.user?.hasCompletedOnboarding === false) {
        router.replace("/(auth)/onboarding");
      } else {
        router.replace("/(tabs)");
      }
    } catch (error: any) {
      const msg = error?.message || "";
      if (msg.includes("hủy")) {
        return;
      }

      const serverMsg =
        error?.response?.data?.message || error?.response?.data?.error;
      Alert.alert(
        "Đăng ký Google thất bại",
        serverMsg || msg || "Không thể tiếp tục với Google.",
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

        <Text style={styles.title}>Đăng Ký</Text>

        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Họ và Tên (*)"
            placeholderTextColor="#999"
            ref={fullNameRef}
            value={fullName}
            onChangeText={setFullName}
            editable={!isBusy}
          />

          <TextInput
            style={styles.input}
            placeholder="Email (*)"
            placeholderTextColor="#999"
            ref={emailRef}
            keyboardType="email-address"
            autoCapitalize="none"
            maxLength={100}
            value={email}
            onChangeText={setEmail}
            editable={!isBusy}
          />

          <View style={styles.passBox}>
            <TextInput
              ref={passwordRef}
              style={styles.passInput}
              placeholder="Mật khẩu"
              placeholderTextColor="#999"
              secureTextEntry={!showPass}
              maxLength={50}
              value={password}
              onChangeText={handlePasswordChange}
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
          {passwordError ? (
            <Text style={styles.fieldErrorText}>{passwordError}</Text>
          ) : null}

          <View style={styles.passBox}>
            <TextInput
              ref={confirmPassRef}
              style={styles.passInput}
              placeholder="Xác nhận mật khẩu"
              placeholderTextColor="#999"
              secureTextEntry={!showConfirmPass}
              maxLength={50}
              value={confirmPass}
              onChangeText={setConfirmPass}
              editable={!isBusy}
            />
            <TouchableOpacity
              onPress={() => setShowConfirmPass(!showConfirmPass)}
              disabled={isBusy}
            >
              <Ionicons
                name={showConfirmPass ? "eye-off" : "eye"}
                size={20}
                color="#1A1A1A"
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.checkRow}
            onPress={() => setAgreeTerms(!agreeTerms)}
            disabled={isBusy}
          >
            <Ionicons
              name={agreeTerms ? "checkbox" : "square-outline"}
              size={16}
              color={agreeTerms ? "#198762" : "#B0B0B0"}
            />
            <Text style={styles.checkText}>
              Chấp nhận các{" "}
              <Text
                style={styles.linkText}
                onPress={() =>
                  router.push({ pathname: "/legal", params: { tab: "terms" } } as any)
                }
              >
                Điều khoản dịch vụ
              </Text>
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.checkRow}
            onPress={() => setAgreePrivacy(!agreePrivacy)}
            disabled={isBusy}
          >
            <Ionicons
              name={agreePrivacy ? "checkbox" : "square-outline"}
              size={16}
              color={agreePrivacy ? "#198762" : "#B0B0B0"}
            />
            <Text style={styles.checkText}>
              Chấp nhận các{" "}
              <Text
                style={styles.linkText}
                onPress={() =>
                  router.push({ pathname: "/legal", params: { tab: "privacy" } } as any)
                }
              >
                Chính sách quyền riêng tư
              </Text>
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.blackBtn, isBusy && { opacity: 0.7 }]}
            onPress={handleRegister}
            disabled={isBusy}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.blackBtnText}>Đăng ký</Text>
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
            onPress={handleGoogleRegister}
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
          <Text style={styles.footerText}>Bạn đã có tài khoản ? </Text>
          <TouchableOpacity onPress={() => router.back()} disabled={isBusy}>
            <Text style={styles.footerLink}>Đăng nhập ngay</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF7EE" },
  scroll: { flexGrow: 1, paddingBottom: 32 },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "#1A1A1A",
    textAlign: "center",
    marginVertical: 14,
  },
  form: { paddingHorizontal: 32 },
  input: {
    backgroundColor: "#ECE9E1",
    borderWidth: 1,
    borderColor: "#DCD8CE",
    borderRadius: 6,
    height: 44,
    paddingHorizontal: 14,
    fontSize: 13,
    color: "#1A1A1A",
    marginBottom: 12,
  },
  fieldErrorText: {
    color: "#D9534F",
    fontSize: 12,
    marginTop: -6,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  passBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ECE9E1",
    borderWidth: 1,
    borderColor: "#DCD8CE",
    borderRadius: 6,
    height: 44,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  passInput: { flex: 1, fontSize: 13, color: "#1A1A1A" },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  checkText: { fontSize: 11, color: "#888" },
  linkText: { color: "#2E7D67", textDecorationLine: "underline" },
  blackBtn: {
    backgroundColor: "#111111",
    height: 42,
    borderRadius: 10,
    paddingHorizontal: 36,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginTop: 14,
  },
  blackBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  dividerWrap: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 20,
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
    marginBottom: 16,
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
  footerRow: { flexDirection: "row", justifyContent: "center", marginTop: 12 },
  footerText: { fontSize: 12, color: "#888" },
  footerLink: {
    fontSize: 12,
    color: "#2E7D67",
    fontWeight: "700",
    textDecorationLine: "underline",
  },
});
