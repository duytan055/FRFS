import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons, FontAwesome } from "@expo/vector-icons";
import AuthHeader from "../../src/components/auth/AuthHeader";

export default function LoginScreen() {
  const router = useRouter();
  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(false);

  const handleLogin = () => {
    // Chuyển về tab Cá nhân với trạng thái đã đăng nhập
    router.replace({
      pathname: "/(tabs)/profile",
      params: { loggedIn: "true" },
    });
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
            placeholder="Email/Số điện thoại"
            placeholderTextColor="#999"
            value={account}
            onChangeText={setAccount}
          />

          <View style={styles.passBox}>
            <TextInput
              style={styles.passInput}
              placeholder="Mật khẩu"
              placeholderTextColor="#999"
              secureTextEntry={!showPass}
              value={password}
              onChangeText={setPassword}
            />
            <TouchableOpacity onPress={() => setShowPass(!showPass)}>
              <Ionicons
                name={showPass ? "eye-off" : "eye"}
                size={20}
                color="#1A1A1A"
              />
            </TouchableOpacity>
          </View>

          <View style={styles.optionRow}>
            <TouchableOpacity
              style={styles.rememberRow}
              onPress={() => setRemember(!remember)}
            >
              <Ionicons
                name={remember ? "checkbox" : "square-outline"}
                size={16}
                color={remember ? "#198762" : "#B0B0B0"}
              />
              <Text style={styles.rememberText}>Nhớ mật khẩu</Text>
            </TouchableOpacity>

            <TouchableOpacity>
              <Text style={styles.forgotText}>Quên mật khẩu ?</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.blackBtn}
            onPress={handleLogin}
            activeOpacity={0.85}
          >
            <Text style={styles.blackBtnText}>Đăng nhập</Text>
          </TouchableOpacity>
        </View>

        {/* Đường kẻ ngăn cách HOẶC */}
        <View style={styles.dividerWrap}>
          <View style={styles.line} />
          <Text style={styles.orLabel}>HOẶC</Text>
          <View style={styles.line} />
        </View>

        {/* Đăng nhập mạng xã hội */}
        <View style={styles.socialRow}>
          <TouchableOpacity style={styles.fbCircle} onPress={handleLogin}>
            <FontAwesome name="facebook" size={26} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.ggCircle} onPress={handleLogin}>
            <FontAwesome name="google" size={24} color="#DB4437" />
          </TouchableOpacity>
        </View>

        {/* Link chuyển sang Đăng ký */}
        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Bạn chưa có tài khoản ? </Text>
          <TouchableOpacity onPress={() => router.push("/(auth)/register")}>
            <Text style={styles.footerLink}>Đăng ký tại đây</Text>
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
  fbCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#1877F2",
    justifyContent: "center",
    alignItems: "center",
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
