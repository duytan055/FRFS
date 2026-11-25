import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

export default function InfoSettingsScreen() {
  const router = useRouter();

  const infoRows = [
    {
      label: "Về ứng dụng FRFS",
      detail: "Nền tảng khám phá & đánh giá ẩm thực địa phương Quy Nhơn.",
    },
    {
      label: "Điều khoản dịch vụ",
      detail: "Quy định sử dụng và đăng tải nội dung đánh giá.",
    },
    {
      label: "Chính sách quyền riêng tư",
      detail: "Cam kết bảo vệ dữ liệu cá nhân và vị trí người dùng.",
    },
    {
      label: "Trung tâm trợ giúp & Báo lỗi",
      detail: "Liên hệ hỗ trợ: support@frfs.vn",
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color="#1A1A1A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Thông tin ứng dụng</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* Thẻ giới thiệu phiên bản */}
        <View style={styles.brandCard}>
          <View style={styles.logoBadge}>
            <Ionicons name="restaurant" size={32} color="#198762" />
          </View>
          <Text style={styles.appName}>FRFS - Food Review</Text>
          <Text style={styles.version}>Phiên bản v1.0.0</Text>
        </View>

        {/* Các mục thông tin */}
        <View style={styles.listBox}>
          {infoRows.map((item, idx) => (
            <TouchableOpacity
              key={item.label}
              style={[
                styles.infoRow,
                idx < infoRows.length - 1 && styles.divider,
              ]}
              onPress={() => Alert.alert(item.label, item.detail)}
            >
              <Text style={styles.infoLabel}>{item.label}</Text>
              <Ionicons name="chevron-forward" size={18} color="#888" />
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.copyright}>
          © 2026 FRFS Team. All rights reserved.
        </Text>
      </ScrollView>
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
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: "800", color: "#1A1A1A" },
  scroll: { paddingBottom: 40, paddingTop: 10 },
  brandCard: {
    alignItems: "center",
    backgroundColor: "#F3F7F5",
    borderRadius: 20,
    padding: 24,
    marginBottom: 20,
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  appName: { fontSize: 18, fontWeight: "800", color: "#1A1A1A" },
  version: { fontSize: 13, color: "#198762", fontWeight: "600", marginTop: 4 },
  listBox: {
    backgroundColor: "#F6F8F7",
    borderRadius: 16,
    paddingHorizontal: 16,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
  },
  divider: { borderBottomWidth: 1, borderBottomColor: "#E6EAE8" },
  infoLabel: { fontSize: 14, fontWeight: "600", color: "#1A1A1A" },
  copyright: {
    textAlign: "center",
    fontSize: 12,
    color: "#999",
    marginTop: 28,
  },
});
