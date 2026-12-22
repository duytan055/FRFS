import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AuthHeader from "../../src/components/auth/AuthHeader";
import { forgotPasswordApi } from "../../src/services/auth.service";
import {
  EMAIL_MAX_LENGTH,
  getPasswordLengthError,
  isValidEmail,
  PASSWORD_MAX_LENGTH,
} from "../../src/utils/authValidation";

const RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_FAILED_ATTEMPTS = 5;

type Step = "EMAIL" | "OTP" | "NEW_PASSWORD";

export default function ForgotPasswordScreen() {
  const router = useRouter();

  const [step, setStep] = useState<Step>("EMAIL");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);

  const [loading, setLoading] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [attemptsRemaining, setAttemptsRemaining] = useState(
    OTP_MAX_FAILED_ATTEMPTS,
  );
  const [lockSecondsLeft, setLockSecondsLeft] = useState(0);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  useEffect(() => {
    if (lockSecondsLeft <= 0) return;
    const timer = setInterval(() => {
      setLockSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockSecondsLeft]);

  const getErrMsg = (error: any, fallback: string) =>
    error?.response?.data?.message || error?.message || fallback;

  // Bước 1: Gửi OTP về email
  const handleSendOtp = async () => {
    const normalized = email.trim().toLowerCase();
    if (!isValidEmail(normalized)) {
      Alert.alert("Thông báo", "Vui lòng nhập địa chỉ email hợp lệ.");
      return;
    }

    try {
      setLoading(true);
      const res = await forgotPasswordApi.requestOtp(normalized);
      setEmail(normalized);
      setOtp("");
      setStep("OTP");
      setSecondsLeft(RESEND_COOLDOWN_SECONDS);
      Alert.alert(
        "Đã gửi OTP",
        res?.message ||
          "Mã OTP (hiệu lực 5 phút) đã được gửi về email của bạn.",
      );
    } catch (error: any) {
      Alert.alert("Lỗi", getErrMsg(error, "Không thể gửi mã OTP lúc này."));
    } finally {
      setLoading(false);
    }
  };

  // Gửi lại OTP cho mục đích FORGOT_PASSWORD
  const handleResendOtp = async () => {
    if (secondsLeft > 0 || lockSecondsLeft > 0 || loading) return;
    try {
      setLoading(true);
      const res = await forgotPasswordApi.resendOtp(email);
      setOtp("");
      setSecondsLeft(RESEND_COOLDOWN_SECONDS);
      if (attemptsRemaining === 0) {
        setAttemptsRemaining(OTP_MAX_FAILED_ATTEMPTS);
      }
      Alert.alert(
        "Đã gửi lại OTP",
        res?.message || "Mã OTP mới (hiệu lực 5 phút) đã được gửi về email.",
      );
    } catch (error: any) {
      if (error?.response?.data?.code === "OTP_TEMPORARILY_LOCKED") {
        setAttemptsRemaining(0);
        setLockSecondsLeft(
          Math.max(0, Number(error.response?.data?.retryAfterSeconds) || 0),
        );
      }
      Alert.alert("Lỗi", getErrMsg(error, "Không thể gửi lại mã OTP lúc này."));
    } finally {
      setLoading(false);
    }
  };

  // Bước 2: Xác thực OTP -> nhận resetToken
  const handleVerifyOtp = async () => {
    if (otp.length !== 6) {
      Alert.alert("Thông báo", "Vui lòng nhập đủ 6 chữ số OTP.");
      return;
    }

    try {
      setLoading(true);
      const res = await forgotPasswordApi.verifyOtp(email, otp);
      const token = res?.data?.resetToken || res?.resetToken;
      if (!token) {
        throw new Error("Không nhận được token đặt lại mật khẩu.");
      }
      setResetToken(token);
      setStep("NEW_PASSWORD");
    } catch (error: any) {
      const remaining = Number(error.response?.data?.attemptsRemaining);
      if (Number.isInteger(remaining) && remaining >= 0) {
        setAttemptsRemaining(remaining);
      }
      if (error.response?.data?.code === "OTP_TEMPORARILY_LOCKED") {
        setAttemptsRemaining(0);
        setLockSecondsLeft(
          Math.max(0, Number(error.response?.data?.retryAfterSeconds) || 0),
        );
      }
      Alert.alert(
        "Xác thực thất bại",
        getErrMsg(error, "Mã OTP không chính xác hoặc đã hết hạn."),
      );
    } finally {
      setLoading(false);
    }
  };

  // Bước 3: Đặt lại mật khẩu mới bằng resetToken
  const handleResetPassword = async () => {
    const passwordError = getPasswordLengthError(newPassword, "Mật khẩu mới");
    if (passwordError) {
      Alert.alert("Thông báo", passwordError);
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert("Thông báo", "Mật khẩu xác nhận không khớp.");
      return;
    }

    try {
      setLoading(true);
      const res = await forgotPasswordApi.resetPassword(
        resetToken,
        newPassword,
      );
      Alert.alert(
        "Thành công",
        res?.message || "Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.",
        [{ text: "Đăng nhập ngay", onPress: () => router.back() }],
      );
    } catch (error: any) {
      Alert.alert(
        "Lỗi đặt lại mật khẩu",
        getErrMsg(error, "Không thể đặt lại mật khẩu lúc này."),
      );
    } finally {
      setLoading(false);
    }
  };

  const canResend = secondsLeft <= 0 && lockSecondsLeft <= 0 && !loading;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AuthHeader />

        <Text style={styles.title}>Quên Mật Khẩu</Text>

        {step === "EMAIL" && (
          <View style={styles.form}>
            <Text style={styles.subtitle}>
              Nhập email tài khoản để nhận mã OTP khôi phục mật khẩu (hiệu lực 5
              phút).
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Email (*)"
              placeholderTextColor="#999"
              keyboardType="email-address"
              autoCapitalize="none"
              maxLength={EMAIL_MAX_LENGTH}
              value={email}
              onChangeText={setEmail}
              editable={!loading}
            />

            <TouchableOpacity
              style={[styles.blackBtn, loading && styles.btnDisabled]}
              onPress={handleSendOtp}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.blackBtnText}>Gửi mã OTP</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {step === "OTP" && (
          <View style={styles.form}>
            <Text style={styles.subtitle}>
              Đã gửi mã OTP 6 số về <Text style={styles.bold}>{email}</Text>
            </Text>

            <TextInput
              style={styles.otpInput}
              placeholder="Nhập 6 số OTP"
              placeholderTextColor="#999"
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChangeText={(text) =>
                setOtp(text.replace(/\D/g, "").slice(0, 6))
              }
              editable={!loading}
            />
            {attemptsRemaining < OTP_MAX_FAILED_ATTEMPTS ||
            lockSecondsLeft > 0 ? (
              <Text style={styles.attemptsText}>
                {attemptsRemaining > 0
                  ? `Còn ${attemptsRemaining}/${OTP_MAX_FAILED_ATTEMPTS} lần nhập sai trước khi OTP tạm khóa 15 phút.`
                  : lockSecondsLeft > 0
                    ? `OTP đang tạm khóa, thử lại sau ${lockSecondsLeft} giây.`
                    : "Đã hết lượt thử OTP. Vui lòng gửi mã mới."}
              </Text>
            ) : null}

            <TouchableOpacity
              style={[styles.blackBtn, loading && styles.btnDisabled]}
              onPress={handleVerifyOtp}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.blackBtnText}>Xác nhận OTP</Text>
              )}
            </TouchableOpacity>

            <View style={styles.actionRow}>
              <TouchableOpacity
                onPress={() => setStep("EMAIL")}
                disabled={loading}
              >
                <Text style={styles.linkText}>Đổi email</Text>
              </TouchableOpacity>

              <TouchableOpacity
                disabled={!canResend}
                onPress={handleResendOtp}
                activeOpacity={0.75}
              >
                <Text
                  style={[styles.linkText, !canResend && styles.disabledText]}
                >
                  {lockSecondsLeft > 0
                    ? `Tạm khóa ${lockSecondsLeft}s`
                    : secondsLeft > 0
                      ? `Gửi lại sau ${secondsLeft}s`
                      : "Gửi lại"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {step === "NEW_PASSWORD" && (
          <View style={styles.form}>
            <Text style={styles.subtitle}>
              Nhập mật khẩu mới cho <Text style={styles.bold}>{email}</Text>
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Mật khẩu mới (8–100 ký tự)"
              placeholderTextColor="#999"
              secureTextEntry={!showPass}
              maxLength={PASSWORD_MAX_LENGTH}
              value={newPassword}
              onChangeText={setNewPassword}
              editable={!loading}
            />

            <View style={styles.passBox}>
              <TextInput
                style={styles.passInput}
                placeholder="Xác nhận mật khẩu mới"
                placeholderTextColor="#999"
                secureTextEntry={!showPass}
                maxLength={PASSWORD_MAX_LENGTH}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                editable={!loading}
              />
              <TouchableOpacity onPress={() => setShowPass(!showPass)}>
                <Ionicons
                  name={showPass ? "eye-off" : "eye"}
                  size={20}
                  color="#1A1A1A"
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.blackBtn, loading && styles.btnDisabled]}
              onPress={handleResetPassword}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.blackBtnText}>Đặt lại mật khẩu</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity
          style={styles.footerWrap}
          onPress={() => router.back()}
          disabled={loading}
        >
          <Text style={styles.footerLink}>Quay lại đăng nhập</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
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
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: "#333",
    textAlign: "center",
    marginBottom: 16,
  },
  bold: { fontWeight: "700", color: "#1A1A1A" },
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
  otpInput: {
    backgroundColor: "#ECE9E1",
    borderWidth: 1,
    borderColor: "#DCD8CE",
    borderRadius: 6,
    height: 48,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: 6,
    color: "#1A1A1A",
    marginBottom: 14,
  },
  attemptsText: {
    color: "#A33A2B",
    fontSize: 12,
    marginTop: 8,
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
  blackBtn: {
    backgroundColor: "#111111",
    height: 42,
    borderRadius: 10,
    paddingHorizontal: 28,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginTop: 8,
    minWidth: 150,
  },
  btnDisabled: { opacity: 0.7 },
  blackBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  actionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 14,
  },
  linkText: {
    fontSize: 13,
    color: "#2E7D67",
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  disabledText: { opacity: 0.45 },
  footerWrap: { alignItems: "center", marginTop: 24 },
  footerLink: {
    fontSize: 12,
    color: "#2E7D67",
    fontWeight: "700",
    textDecorationLine: "underline",
  },
});
