import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AuthHeader from "../../src/components/auth/AuthHeader";
import { authApi } from "../../src/services/auth.service";

export default function RegisterScreen() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [agreePrivacy, setAgreePrivacy] = useState(true);
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!fullName.trim() || !email.trim() || !password) {
      Alert.alert(
        "Thông báo",
        "Vui lòng nhập đầy đủ họ tên, email và mật khẩu.",
      );
      return;
    }
    if (password.length < 6) {
      Alert.alert("Thông báo", "Mật khẩu phải có ít nhất 6 ký tự.");
      return;
    }
    if (password !== confirmPass) {
      Alert.alert("Thông báo", "Mật khẩu xác nhận không khớp.");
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
      await authApi.register(fullName.trim(), email.trim(), password);
      Alert.alert("Thành công", "Mã OTP đã được gửi đến email của bạn.");
      router.push({
        pathname: "/(auth)/otp",
        params: { email: email.trim(), purpose: "REGISTER" },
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
            value={fullName}
            onChangeText={setFullName}
          />

          <TextInput
            style={styles.input}
            placeholder="Email (*)"
            placeholderTextColor="#999"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />

          <TextInput
            style={styles.input}
            placeholder="Mật khẩu"
            placeholderTextColor="#999"
            secureTextEntry={!showPass}
            value={password}
            onChangeText={setPassword}
          />

          <View style={styles.passBox}>
            <TextInput
              style={styles.passInput}
              placeholder="Xác nhận mật khẩu"
              placeholderTextColor="#999"
              secureTextEntry={!showPass}
              value={confirmPass}
              onChangeText={setConfirmPass}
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
            style={styles.checkRow}
            onPress={() => setAgreeTerms(!agreeTerms)}
          >
            <Ionicons
              name={agreeTerms ? "checkbox" : "square-outline"}
              size={16}
              color={agreeTerms ? "#198762" : "#B0B0B0"}
            />
            <Text style={styles.checkText}>
              Chấp nhận các{" "}
              <Text style={styles.linkText}>Điều khoản dịch vụ</Text>
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.checkRow}
            onPress={() => setAgreePrivacy(!agreePrivacy)}
          >
            <Ionicons
              name={agreePrivacy ? "checkbox" : "square-outline"}
              size={16}
              color={agreePrivacy ? "#198762" : "#B0B0B0"}
            />
            <Text style={styles.checkText}>
              Chấp nhận các{" "}
              <Text style={styles.linkText}>Chính sách quyền riêng tư</Text>
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.blackBtn, loading && { opacity: 0.7 }]}
            onPress={handleRegister}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.blackBtnText}>Đăng ký</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Bạn đã có tài khoản ? </Text>
          <TouchableOpacity onPress={() => router.back()}>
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
  footerRow: { flexDirection: "row", justifyContent: "center", marginTop: 24 },
  footerText: { fontSize: 12, color: "#888" },
  footerLink: {
    fontSize: 12,
    color: "#2E7D67",
    fontWeight: "700",
    textDecorationLine: "underline",
  },
});
