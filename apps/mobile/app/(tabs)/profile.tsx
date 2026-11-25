import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

const MY_POSTS = [
  {
    id: "1",
    name: "Bánh xèo tôm nhảy",
    category: "Món khô",
    likes: "100 Likes",
    comments: "50 Comments",
    date: "17/11/2025",
    image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=300",
  },
  {
    id: "2",
    name: "Bún chả cá",
    category: "Món nước",
    likes: "20 Likes",
    comments: "",
    date: "12/8/2025",
    image: "https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?w=300",
  },
  {
    id: "3",
    name: "Bánh tráng trộn",
    category: "Ăn vặt",
    likes: "10 Likes",
    comments: "2 Comments",
    date: "20/10/2025",
    image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=300",
  },
];

export default function ProfileScreen() {
  const router = useRouter();
  const { loggedIn, userName } = useLocalSearchParams<{
    loggedIn?: string;
    userName?: string;
  }>();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [displayName, setDisplayName] = useState("Nguyễn Văn A");

  useEffect(() => {
    if (loggedIn === "true") {
      setIsLoggedIn(true);
    } else if (loggedIn === "false") {
      setIsLoggedIn(false);
    }
    if (userName) {
      setDisplayName(userName);
    }
  }, [loggedIn, userName]);

  // Tự động tạo @username không dấu từ tên người dùng nhập
  const userHandle =
    "@" +
    displayName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .replace(/\s+/g, "");

  if (isLoggedIn) {
    return (
      <SafeAreaView style={styles.loggedContainer}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Hồ sơ cá nhân</Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity
                style={styles.iconCircle}
                onPress={() => setIsLoggedIn(false)}
              >
                <Ionicons name="log-out-outline" size={22} color="#D9534F" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.iconCircle}
                onPress={() => router.push("/settings" as any)}
              >
                <Ionicons name="settings-outline" size={22} color="#1A1A1A" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Thông tin người dùng */}
          <View style={styles.userRow}>
            <View style={styles.userAvatar}>
              <Ionicons name="person" size={44} color="#FFFFFF" />
            </View>
            <View>
              <Text style={styles.userName}>{displayName}</Text>
              <Text style={styles.userHandle}>{userHandle}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Danh sách bài đăng của tôi */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Bài đăng của tôi</Text>
            <TouchableOpacity>
              <Text style={styles.seeAll}>Xem tất cả</Text>
            </TouchableOpacity>
          </View>

          {MY_POSTS.map((post, index) => (
            <View
              key={post.id}
              style={[
                styles.postRow,
                index < MY_POSTS.length - 1 && styles.postDivider,
              ]}
            >
              <Image source={{ uri: post.image }} style={styles.postImg} />
              <View style={styles.postInfo}>
                <View style={styles.postTitleRow}>
                  <Text style={styles.postName}>{post.name}</Text>
                  <Text style={styles.postDate}>{post.date}</Text>
                </View>
                <Text style={styles.postCategory}>{post.category}</Text>
                <Text style={styles.postStat}>{post.likes}</Text>
                {post.comments ? (
                  <Text style={styles.postStat}>{post.comments}</Text>
                ) : null}
              </View>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.guestContainer}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Hồ sơ cá nhân</Text>
          <TouchableOpacity
            style={styles.settingBtn}
            onPress={() => router.push("/settings" as any)}
          >
            <Ionicons name="settings-outline" size={24} color="#1A1A1A" />
          </TouchableOpacity>
        </View>

        <View style={styles.guestCard}>
          <View style={styles.avatarRing}>
            <Ionicons name="restaurant-outline" size={38} color="#198762" />
          </View>

          <Text style={styles.welcomeTitle}>Khám phá ẩm thực cùng FRFS</Text>
          <Text style={styles.welcomeSub}>
            Đăng nhập để lưu quán ngon yêu thích, viết đánh giá và chia sẻ địa
            điểm ăn uống của bạn.
          </Text>

          <View style={styles.authButtons}>
            <TouchableOpacity
              style={styles.primaryBtn}
              activeOpacity={0.85}
              onPress={() => router.push("/(auth)/login")}
            >
              <Text style={styles.primaryBtnText}>Đăng nhập</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryBtn}
              activeOpacity={0.85}
              onPress={() => router.push("/(auth)/register")}
            >
              <Text style={styles.secondaryBtnText}>Đăng ký</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.sectionLabel}>Tiện ích & Hỗ trợ</Text>
        <View style={styles.menuBox}>
          {[
            {
              icon: "location-outline",
              label: "Khu vực mặc định",
              value: "Quy Nhơn",
            },
            {
              icon: "help-circle-outline",
              label: "Hướng dẫn sử dụng FRFS",
              value: "",
            },
            {
              icon: "shield-checkmark-outline",
              label: "Điều khoản & Chính sách",
              value: "",
            },
          ].map((item, idx, arr) => (
            <TouchableOpacity
              key={item.label}
              style={[
                styles.menuRow,
                idx < arr.length - 1 && styles.menuDivider,
              ]}
            >
              <View style={styles.menuLeft}>
                <View style={styles.menuIconBg}>
                  <Ionicons name={item.icon as any} size={20} color="#198762" />
                </View>
                <Text style={styles.menuLabel}>{item.label}</Text>
              </View>
              <View style={styles.menuRight}>
                {item.value ? (
                  <Text style={styles.menuValue}>{item.value}</Text>
                ) : null}
                <Ionicons name="chevron-forward" size={18} color="#999" />
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loggedContainer: { flex: 1, backgroundColor: "#FFFFFF" },
  guestContainer: { flex: 1, backgroundColor: "#F9FAF9" },
  scroll: { padding: 20, paddingBottom: 120 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  title: { fontSize: 26, fontWeight: "800", color: "#1A1A1A" },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F4F6F5",
    justifyContent: "center",
    alignItems: "center",
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    marginBottom: 8,
  },
  userAvatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: "#2B8A7E",
    justifyContent: "center",
    alignItems: "center",
  },
  userName: { fontSize: 20, fontWeight: "800", color: "#1A1A1A" },
  userHandle: { fontSize: 14, color: "#666", marginTop: 4 },
  divider: { height: 1, backgroundColor: "#EEEEEE", marginVertical: 18 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 17, fontWeight: "800", color: "#1A1A1A" },
  seeAll: { fontSize: 13, fontWeight: "600", color: "#198762" },
  postRow: {
    flexDirection: "row",
    paddingVertical: 12,
    gap: 14,
  },
  postDivider: {
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  postImg: {
    width: 92,
    height: 76,
    borderRadius: 14,
    backgroundColor: "#EEE",
  },
  postInfo: { flex: 1 },
  postTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  postName: { fontSize: 15, fontWeight: "700", color: "#1A1A1A" },
  postDate: { fontSize: 11, color: "#888" },
  postCategory: { fontSize: 12, color: "#666", marginVertical: 3 },
  postStat: { fontSize: 12, fontWeight: "600", color: "#198762", marginTop: 1 },
  settingBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  guestCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E8EFEA",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: 24,
  },
  avatarRing: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: "#E6F4EF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  welcomeTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#1A1A1A",
    textAlign: "center",
  },
  welcomeSub: {
    fontSize: 13,
    color: "#666",
    textAlign: "center",
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 20,
  },
  authButtons: { flexDirection: "row", gap: 12, width: "100%" },
  primaryBtn: {
    flex: 1,
    backgroundColor: "#198762",
    height: 46,
    borderRadius: 23,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
  secondaryBtn: {
    flex: 1,
    backgroundColor: "#E6F4EF",
    height: 46,
    borderRadius: 23,
    justifyContent: "center",
    alignItems: "center",
  },
  secondaryBtnText: { color: "#198762", fontWeight: "700", fontSize: 15 },
  sectionLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1A1A1A",
    marginBottom: 10,
    marginLeft: 4,
  },
  menuBox: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#EEEEEE",
  },
  menuRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 15,
  },
  menuDivider: { borderBottomWidth: 1, borderBottomColor: "#F2F2F2" },
  menuLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  menuIconBg: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#E6F4EF",
    justifyContent: "center",
    alignItems: "center",
  },
  menuLabel: { fontSize: 14, fontWeight: "600", color: "#1A1A1A" },
  menuRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  menuValue: { fontSize: 13, color: "#198762", fontWeight: "600" },
});
