import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

const MENU_ITEMS = [
  {
    id: "account",
    title: "Tài khoản",
    sub: "Thông tin cá nhân, số điện thoại, email",
    icon: "person-outline",
    route: "/settings/account",
  },
  {
    id: "security",
    title: "Bảo mật",
    sub: "Đổi mật khẩu, xác thực 2 lớp, liên kết",
    icon: "lock-closed-outline",
    route: "/settings/security",
  },
  {
    id: "notifications",
    title: "Thông báo",
    sub: "Tương tác bài viết, quán mới gần bạn",
    icon: "notifications-outline",
    route: "/settings/notifications",
  },
  {
    id: "info",
    title: "Thông tin & Hỗ trợ",
    sub: "Phiên bản v1.0.0, điều khoản, chính sách",
    icon: "information-circle-outline",
    route: "/settings/info",
  },
] as const;

export default function SettingsScreen() {
  const router = useRouter();

  const handleLogout = () => {
    Alert.alert("Đăng xuất", "Bạn có chắc muốn đăng xuất khỏi tài khoản?", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Đăng xuất",
        style: "destructive",
        onPress: () =>
          router.replace({
            pathname: "/(tabs)/profile",
            params: { loggedIn: "false" },
          }),
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header có nút quay lại */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color="#1A1A1A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Cài đặt</Text>
        <View style={{ width: 32 }} />
      </View>

      {/* Danh sách 4 mục cài đặt */}
      <View style={styles.menuList}>
        {MENU_ITEMS.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={styles.menuCard}
            activeOpacity={0.75}
            onPress={() => router.push(item.route as any)}
          >
            <View style={styles.iconBox}>
              <Ionicons name={item.icon as any} size={20} color="#198762" />
            </View>
            <View style={styles.menuTextWrap}>
              <Text style={styles.menuTitle}>{item.title}</Text>
              <Text style={styles.menuSub}>{item.sub}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#888" />
          </TouchableOpacity>
        ))}
      </View>

      {/* Nút Đăng xuất đỏ */}
      <TouchableOpacity
        style={styles.logoutBtn}
        activeOpacity={0.85}
        onPress={handleLogout}
      >
        <Ionicons name="log-out-outline" size={20} color="#FFFFFF" />
        <Text style={styles.logoutText}>Đăng xuất</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF", paddingHorizontal: 20 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    marginBottom: 12,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 20, fontWeight: "800", color: "#1A1A1A" },
  menuList: { gap: 12 },
  menuCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F5F4",
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#E3F2EC",
    justifyContent: "center",
    alignItems: "center",
  },
  menuTextWrap: { flex: 1 },
  menuTitle: { fontSize: 15, fontWeight: "700", color: "#1A1A1A" },
  menuSub: { fontSize: 12, color: "#777", marginTop: 2 },
  logoutBtn: {
    flexDirection: "row",
    backgroundColor: "#DC2626",
    height: 48,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 28,
  },
  logoutText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
});
