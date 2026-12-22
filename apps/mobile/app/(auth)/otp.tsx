import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import AuthHeader from "../../src/components/auth/AuthHeader";
import { authApi } from "../../src/services/auth.service";
import { api } from "../../src/services/api";

const RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_FAILED_ATTEMPTS = 5;

export default function OtpScreen() {
  const router = useRouter();
  const { email, purpose } = useLocalSearchParams<{
    email?: string;
    purpose?: "REGISTER" | "2FA";
  }>();

  const [otp, setOtp] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(RESEND_COOLDOWN_SECONDS);
  const [attemptsRemaining, setAttemptsRemaining] = useState(
    OTP_MAX_FAILED_ATTEMPTS,
  );
  const [lockSecondsLeft, setLockSecondsLeft] = useState(0);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const normalizedEmail = String(email || "")
    .trim()
    .toLowerCase();
  const resolvedPurpose: "REGISTER" | "2FA" =
    purpose === "2FA" ? "2FA" : "REGISTER";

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

  const handleOtpChange = (text: string) => {
    const digitsOnly = text.replace(/\D/g, "").slice(0, 6);
    setOtp(digitsOnly);
  };

  const handleConfirm = async () => {
    if (!normalizedEmail) {
      Alert.alert("Lỗi", "Không tìm thấy email cần xác thực.");
      return;
    }
    if (otp.length !== 6) {
      Alert.alert("Thông báo", "Vui lòng nhập đủ 6 chữ số OTP.");
      return;
    }

    try {
      setLoading(true);
      await authApi.verifyOtp(normalizedEmail, otp, resolvedPurpose);

      if (resolvedPurpose === "REGISTER") {
        router.replace("/(auth)/onboarding");
      } else {
        router.replace("/(tabs)");
      }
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
      const message =
        error.response?.data?.message ||
        "Mã OTP không chính xác hoặc đã hết hạn.";
      Alert.alert("Xác thực thất bại", message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (
      !normalizedEmail ||
      secondsLeft > 0 ||
      lockSecondsLeft > 0 ||
      resending
    ) {
      return;
    }

    try {
      setResending(true);
      await api.post("/auth/resend-otp", {
        email: normalizedEmail,
        purpose: resolvedPurpose,
      });
      setOtp("");
      setSecondsLeft(RESEND_COOLDOWN_SECONDS);
      if (attemptsRemaining === 0) {
        setAttemptsRemaining(OTP_MAX_FAILED_ATTEMPTS);
      }
      Alert.alert(
        "Đã gửi lại OTP",
        "Mã xác thực mới (hiệu lực 5 phút) đã được gửi tới email của bạn.",
      );
    } catch (error: any) {
      if (error?.response?.data?.code === "OTP_TEMPORARILY_LOCKED") {
        setAttemptsRemaining(0);
        setLockSecondsLeft(
          Math.max(0, Number(error.response?.data?.retryAfterSeconds) || 0),
        );
      }
      const message =
        error.response?.data?.message || "Không thể gửi lại mã OTP lúc này.";
      Alert.alert("Lỗi", message);
    } finally {
      setResending(false);
    }
  };

  const maskedEmail = normalizedEmail
    ? normalizedEmail.replace(
        /(.{2})(.*)(?=@)/,
        (_, a, b) => a + "*".repeat(Math.min(b.length, 5)),
      )
    : "email của bạn";

  const canResend =
    secondsLeft <= 0 && lockSecondsLeft <= 0 && !resending && !loading;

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

        <Text style={styles.title}>Xác thực OTP</Text>
        <Text style={styles.subtitle}>
          Đã gửi mã OTP (hiệu lực 5 phút) về {maskedEmail}
        </Text>

        <View style={styles.form}>
          <TextInput
            style={styles.otpInput}
            placeholder="Nhập 6 số OTP"
            placeholderTextColor="#999"
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            maxLength={6}
            value={otp}
            onChangeText={handleOtpChange}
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

          <View style={styles.actionRow}>
            <View>
              <Text style={styles.timerText}>
                {lockSecondsLeft > 0
                  ? `OTP tạm khóa ${lockSecondsLeft} giây`
                  : secondsLeft > 0
                  ? `Gửi lại sau ${secondsLeft} giây`
                  : "Bạn có thể gửi lại mã OTP"}
              </Text>
              <TouchableOpacity
                disabled={!canResend}
                onPress={handleResend}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.resendText,
                    !canResend && styles.resendDisabled,
                  ]}
                >
                  {resending ? "Đang gửi..." : "Gửi Lại"}
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.confirmBtn, loading && styles.btnDisabled]}
              onPress={handleConfirm}
              disabled={loading || resending}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.confirmText}>Xác Nhận</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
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
    marginTop: 18,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: "#333",
    textAlign: "center",
    marginTop: 8,
    marginBottom: 20,
    paddingHorizontal: 24,
  },
  form: { paddingHorizontal: 32 },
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
    marginBottom: 18,
  },
  attemptsText: {
    color: "#A33A2B",
    fontSize: 12,
    marginTop: 8,
  },
  actionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  timerText: { fontSize: 11, fontWeight: "700", color: "#1A1A1A" },
  resendText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#2E7D67",
    marginTop: 3,
  },
  resendDisabled: {
    opacity: 0.45,
  },
  confirmBtn: {
    backgroundColor: "#111111",
    height: 42,
    borderRadius: 10,
    paddingHorizontal: 28,
    justifyContent: "center",
    alignItems: "center",
    minWidth: 112,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  confirmText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
});
