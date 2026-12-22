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
import { profileAuthApi } from "../../src/services/auth.service";
import { isAccountLockedError } from "../../src/services/api";
import {
  EMAIL_MAX_LENGTH,
  isValidEmail,
} from "../../src/utils/authValidation";

const RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_FAILED_ATTEMPTS = 5;

export default function ChangeEmailScreen() {
  const router = useRouter();

  const [newEmail, setNewEmail] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");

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

  const handleRequestOtp = async () => {
    const normalized = newEmail.trim().toLowerCase();
    if (!isValidEmail(normalized)) {
      Alert.alert("Thông báo", "Vui lòng nhập địa chỉ email mới hợp lệ.");
      return;
    }
    if (secondsLeft > 0 || lockSecondsLeft > 0 || loading) return;

    try {
      setLoading(true);
      const res = await profileAuthApi.requestChangeEmailOtp(normalized);
      const payload = res?.data ?? res;
      setVerifiedEmail(payload?.newEmail || normalized);
      setOtp("");
      setOtpSent(true);
      setSecondsLeft(RESEND_COOLDOWN_SECONDS);
      if (attemptsRemaining === 0) {
        setAttemptsRemaining(OTP_MAX_FAILED_ATTEMPTS);
      }
      Alert.alert(
        "Đã gửi OTP",
        res?.message ||
          "Đã gửi mã OTP xác nhận tới địa chỉ email mới (hiệu lực 5 phút).",
      );
    } catch (error: any) {
      if (isAccountLockedError(error)) return;
      if (error?.response?.data?.code === "OTP_TEMPORARILY_LOCKED") {
        setAttemptsRemaining(0);
        setLockSecondsLeft(
          Math.max(0, Number(error.response?.data?.retryAfterSeconds) || 0),
        );
      }
      Alert.alert("Lỗi", getErrMsg(error, "Không thể gửi mã OTP lúc này."));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmChangeEmail = async () => {
    const target = (verifiedEmail || newEmail).trim().toLowerCase();
    if (!isValidEmail(target)) {
      Alert.alert("Thông báo", "Vui lòng nhập email mới hợp lệ.");
      return;
    }
    if (!otpSent) {
      Alert.alert("Thông báo", "Vui lòng gửi mã OTP tới email mới trước.");
      return;
    }
    if (otp.length !== 6) {
      Alert.alert("Thông báo", "Vui lòng nhập đủ 6 chữ số OTP.");
      return;
    }

    try {
      setLoading(true);
      const res = await profileAuthApi.confirmChangeEmail(target, otp);
      Alert.alert("Thành công", res?.message || "Cập nhật email thành công.", [
        { text: "Xong", onPress: () => router.back() },
      ]);
    } catch (error: any) {
      if (isAccountLockedError(error)) return;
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
        "Cập nhật thất bại",
        getErrMsg(error, "Mã OTP không chính xác hoặc đã hết hạn."),
      );
    } finally {
      setLoading(false);
    }
  };

  const canSendOtp = secondsLeft <= 0 && lockSecondsLeft <= 0 && !loading;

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
        <Text style={styles.title}>Đổi Địa Chỉ Email</Text>
        <Text style={styles.subtitle}>Nhập email mới và nhận mã OTP.</Text>

        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Địa chỉ email mới (*)"
            placeholderTextColor="#999"
            keyboardType="email-address"
            autoCapitalize="none"
            maxLength={EMAIL_MAX_LENGTH}
            value={newEmail}
            onChangeText={(text) => {
              setNewEmail(text);
              if (
                verifiedEmail &&
                text.trim().toLowerCase() !== verifiedEmail
              ) {
                setOtpSent(false);
                setOtp("");
              }
            }}
            editable={!loading}
          />

          <TouchableOpacity
            style={[styles.secondaryBtn, !canSendOtp && styles.btnDisabled]}
            onPress={handleRequestOtp}
            disabled={!canSendOtp}
            activeOpacity={0.85}
          >
            {loading && !otpSent ? (
              <ActivityIndicator color="#1A1A1A" size="small" />
            ) : (
              <Text style={styles.secondaryBtnText}>
                {lockSecondsLeft > 0
                  ? `OTP tạm khóa ${lockSecondsLeft}s`
                  : secondsLeft > 0
                    ? `Gửi lại sau ${secondsLeft}s`
                    : otpSent
                      ? "Gửi lại OTP tới email mới"
                      : "Gửi mã OTP"}
              </Text>
            )}
          </TouchableOpacity>

          {otpSent && (
            <>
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
                onPress={handleConfirmChangeEmail}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.blackBtnText}>Xác nhận đổi email</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>

        <TouchableOpacity
          style={styles.footerWrap}
          onPress={() => router.back()}
          disabled={loading}
        >
          <Text style={styles.footerLink}>Quay lại</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF7EE" },
  scroll: { flexGrow: 1, paddingTop: 28, paddingBottom: 32 },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1A1A1A",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: "#333",
    textAlign: "center",
    marginTop: 8,
    marginBottom: 20,
    paddingHorizontal: 28,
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
  secondaryBtn: {
    backgroundColor: "#ECE9E1",
    borderWidth: 1,
    borderColor: "#2E7D67",
    borderRadius: 8,
    height: 42,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  secondaryBtnText: {
    color: "#2E7D67",
    fontWeight: "700",
    fontSize: 13,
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
    marginBottom: 8,
  },
  blackBtn: {
    backgroundColor: "#111111",
    height: 42,
    borderRadius: 10,
    paddingHorizontal: 28,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginTop: 4,
    minWidth: 170,
  },
  btnDisabled: { opacity: 0.6 },
  blackBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  footerWrap: { alignItems: "center", marginTop: 22 },
  footerLink: {
    fontSize: 12,
    color: "#2E7D67",
    fontWeight: "700",
    textDecorationLine: "underline",
  },
});
