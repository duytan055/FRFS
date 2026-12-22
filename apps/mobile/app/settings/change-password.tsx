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
import { profileAuthApi } from "../../src/services/auth.service";
import { isAccountLockedError } from "../../src/services/api";
import {
  getPasswordLengthError,
  PASSWORD_MAX_LENGTH,
} from "../../src/utils/authValidation";

const RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_FAILED_ATTEMPTS = 5;

export default function ChangePasswordScreen() {
  const router = useRouter();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);

  const [otpRequired, setOtpRequired] = useState(false);
  const [targetEmail, setTargetEmail] = useState("");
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

  const validatePasswords = (): boolean => {
    const passwordError = getPasswordLengthError(
      newPassword,
      "Mật khẩu mới",
    );
    if (passwordError) {
      Alert.alert("Thông báo", passwordError);
      return false;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert("Thông báo", "Mật khẩu xác nhận không khớp.");
      return false;
    }
    return true;
  };

  const sendPasswordOtp = async (showSuccessAlert: boolean) => {
    if (!validatePasswords()) return;
    if (loading) return;

    try {
      setLoading(true);
      const res = await profileAuthApi.requestChangePasswordOtp();
      const payload = res?.data ?? res;
      setTargetEmail(payload?.email || "");
      setOtpRequired(true);
      setSecondsLeft(RESEND_COOLDOWN_SECONDS);
      if (attemptsRemaining === 0) {
        setAttemptsRemaining(OTP_MAX_FAILED_ATTEMPTS);
      }

      if (showSuccessAlert) {
        Alert.alert(
          "Đã gửi mã OTP",
          res?.message ||
            "Vui lòng nhập mã OTP 6 số gửi tới email hiện tại để hoàn tất đổi mật khẩu.",
        );
      }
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

  const handleConfirmChangePassword = async () => {
    if (!validatePasswords()) return;

    // Bước 1: Chưa yêu cầu OTP -> gửi OTP tới mail trước
    if (!otpRequired) {
      await sendPasswordOtp(true);
      return;
    }

    // Bước 2: Đã có ô nhập OTP -> xác thực OTP và đổi mật khẩu
    if (otp.length !== 6) {
      Alert.alert("Thông báo", "Vui lòng nhập đủ 6 chữ số OTP gửi tới mail.");
      return;
    }

    try {
      setLoading(true);
      const res = await profileAuthApi.confirmChangePassword(otp, newPassword);
      Alert.alert("Thành công", res?.message || "Đổi mật khẩu thành công.", [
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
        "Đổi mật khẩu thất bại",
        getErrMsg(error, "Mã OTP không chính xác hoặc đã hết hạn."),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (secondsLeft > 0 || lockSecondsLeft > 0 || loading) return;
    await sendPasswordOtp(true);
  };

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
        <Text style={styles.title}>Đổi Mật Khẩu</Text>
        <Text style={styles.subtitle}>
          {otpRequired
            ? targetEmail
              ? `Nhập mã OTP 6 số đã gửi tới ${targetEmail} để xác nhận đổi mật khẩu.`
              : "Nhập mã OTP 6 số đã gửi tới email hiện tại để xác nhận đổi mật khẩu."
            : "Mật khẩu mới cần từ 8 đến 100 ký tự. Sau khi xác nhận, hệ thống sẽ gửi OTP về email."}
        </Text>

        <View style={styles.form}>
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

          {otpRequired && (
            <>
              <TextInput
                style={styles.otpInput}
                placeholder="Nhập 6 số OTP từ email"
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
                style={[
                  styles.resendBtn,
                  (secondsLeft > 0 || lockSecondsLeft > 0 || loading) &&
                    styles.btnDisabled,
                ]}
                onPress={handleResendOtp}
                disabled={secondsLeft > 0 || lockSecondsLeft > 0 || loading}
                activeOpacity={0.85}
              >
                <Text style={styles.resendBtnText}>
                  {lockSecondsLeft > 0
                    ? `OTP tạm khóa ${lockSecondsLeft}s`
                    : secondsLeft > 0
                      ? `Gửi lại mã OTP sau ${secondsLeft}s`
                      : "Gửi lại mã OTP"}
                </Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity
            style={[styles.blackBtn, loading && styles.btnDisabled]}
            onPress={handleConfirmChangePassword}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.blackBtnText}>
                {otpRequired
                  ? "Xác nhận OTP & đổi mật khẩu"
                  : "Xác nhận đổi mật khẩu"}
              </Text>
            )}
          </TouchableOpacity>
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
  passBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ECE9E1",
    borderWidth: 1,
    borderColor: "#DCD8CE",
    borderRadius: 6,
    height: 44,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  passInput: { flex: 1, fontSize: 13, color: "#1A1A1A" },
  otpInput: {
    backgroundColor: "#ECE9E1",
    borderWidth: 1,
    borderColor: "#2E7D67",
    borderRadius: 6,
    height: 48,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: 6,
    color: "#1A1A1A",
    marginBottom: 10,
  },
  attemptsText: {
    color: "#A33A2B",
    fontSize: 12,
    marginBottom: 8,
  },
  resendBtn: {
    alignSelf: "center",
    paddingVertical: 6,
    marginBottom: 8,
  },
  resendBtnText: {
    color: "#2E7D67",
    fontWeight: "700",
    fontSize: 12,
    textDecorationLine: "underline",
  },
  blackBtn: {
    backgroundColor: "#111111",
    height: 42,
    borderRadius: 10,
    paddingHorizontal: 24,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginTop: 6,
    minWidth: 200,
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
