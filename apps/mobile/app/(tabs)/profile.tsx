import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { authApi, UserProfile } from "../../src/services/auth.service";
import {
  fetchMyPosts,
  deleteFoodPost,
  FoodPostItem,
} from "../../src/services/foodApi";
import { isAccountLockedError } from "../../src/services/api";

const formatDisplayDob = (rawDob?: string) => {
  if (!rawDob) return "";
  if (rawDob.includes("/")) return rawDob;

  const datePart = rawDob.split("T")[0];
  const parts = datePart.split("-");
  if (parts.length === 3 && parts[0].length === 4) {
    const [yyyy, mm, dd] = parts;
    return `${dd}/${mm}/${yyyy}`;
  }

  const d = new Date(rawDob);
  if (Number.isNaN(d.getTime())) return rawDob;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
};

const formatPostDate = (rawDate?: string) => {
  if (!rawDate) return "";
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}`;
};

export default function ProfileScreen() {
  const router = useRouter();
  const { loggedIn, userName } = useLocalSearchParams<{
    loggedIn?: string;
    userName?: string;
  }>();

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<FoodPostItem[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);

  const openPostDetails = (postId: string) => {
    router.push({ pathname: "/food-detail", params: { id: postId } });
  };

  const handleDeletePost = (post: FoodPostItem) => {
    if (deletingPostId) return;

    Alert.alert(
      "Xóa bài đăng",
      `Bạn có chắc muốn xóa "${post.name}"? Hành động này không thể hoàn tác.`,
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Xóa",
          style: "destructive",
          onPress: async () => {
            try {
              setDeletingPostId(post.id);
              const token = await AsyncStorage.getItem("accessToken");
              await deleteFoodPost(post.id, token || undefined);
              setPosts((prev) => prev.filter((item) => item.id !== post.id));
              Alert.alert("Đã xóa", `Đã xóa bài đăng "${post.name}".`);
            } catch (error: any) {
              if (isAccountLockedError(error)) return;
              Alert.alert(
                "Xóa thất bại",
                error?.message || "Không thể xóa bài đăng lúc này.",
              );
            } finally {
              setDeletingPostId(null);
            }
          },
        },
      ],
    );
  };

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const loadProfile = async () => {
        const token = await AsyncStorage.getItem("accessToken");
        let storedUser = await authApi.getStoredUser();

        if (!active) return;

        if (token) {
          setIsLoggedIn(true);

          try {
            const freshProfile = await authApi.getProfile();
            if (active && freshProfile) {
              storedUser = freshProfile;
            }
          } catch {}

          if (!active) return;

          setProfile(
            storedUser || {
              fullName: userName || "",
              email: "",
            },
          );

          setLoadingPosts(true);
          try {
            const userPosts = await fetchMyPosts(token);
            if (active) {
              setPosts(userPosts);
            }
          } catch {
            if (active) {
              setPosts([]);
            }
          } finally {
            if (active) {
              setLoadingPosts(false);
            }
          }
        } else if (loggedIn === "true") {
          setIsLoggedIn(true);
          setProfile({
            fullName: userName || "",
            email: "",
          });
          setPosts([]);
        } else {
          setIsLoggedIn(false);
          setProfile(null);
          setPosts([]);
        }
      };

      loadProfile();
      return () => {
        active = false;
      };
    }, [loggedIn, userName]),
  );

  const handleLogout = () => {
    Alert.alert("Đăng xuất", "Bạn có chắc muốn đăng xuất khỏi tài khoản?", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Đăng xuất",
        style: "destructive",
        onPress: async () => {
          await authApi.logout();
          setIsLoggedIn(false);
          setProfile(null);
          setPosts([]);
        },
      },
    ]);
  };

  const formatDisplayGender = (rawGender?: string) => {
    if (!rawGender) return "";
    const lower = rawGender.toLowerCase();
    if (lower === "male" || lower === "nam") return "Nam";
    if (lower === "female" || lower === "nữ" || lower === "nu") return "Nữ";
    return rawGender;
  };

  const displayName = profile?.fullName || "";
  const userHandle = displayName
    ? "@" +
      displayName
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase()
        .replace(/\s+/g, "")
    : "";

  if (isLoggedIn) {
    const infoItems = [
      { icon: "mail-outline", label: "Email", value: profile?.email },
      {
        icon: "calendar-outline",
        label: "Ngày sinh",
        value: formatDisplayDob(profile?.dob),
      },
      {
        icon: "person-outline",
        label: "Giới tính",
        value: formatDisplayGender(profile?.gender),
      },
      { icon: "location-outline", label: "Địa chỉ", value: profile?.address },
    ].filter((item) => Boolean(item.value));

    return (
      <SafeAreaView style={styles.loggedContainer}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={styles.title}>Hồ sơ cá nhân</Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity
                style={styles.iconCircle}
                onPress={() => router.push("/modal" as any)}
              >
                <Ionicons name="add-outline" size={24} color="#198762" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.iconCircle}
                onPress={handleLogout}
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

          <View style={styles.userRow}>
            {profile?.avatarUrl ? (
              <Image
                source={{ uri: profile.avatarUrl }}
                style={styles.userAvatarImg}
              />
            ) : (
              <View style={styles.userAvatar}>
                <Ionicons name="person" size={44} color="#FFFFFF" />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.userName}>{displayName}</Text>
              {userHandle ? (
                <Text style={styles.userHandle}>{userHandle}</Text>
              ) : null}
            </View>
          </View>

          {infoItems.length > 0 ? (
            <View style={styles.infoCard}>
              {infoItems.map((item, idx) => (
                <View
                  key={item.label}
                  style={[
                    styles.infoRow,
                    idx < infoItems.length - 1 && styles.infoDivider,
                  ]}
                >
                  <View style={styles.infoLeft}>
                    <Ionicons
                      name={item.icon as any}
                      size={16}
                      color="#198762"
                    />
                    <Text style={styles.infoLabel}>{item.label}</Text>
                  </View>
                  <Text style={styles.infoValue}>{item.value}</Text>
                </View>
              ))}
            </View>
          ) : null}

          <View style={styles.divider} />

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Bài đăng của tôi</Text>
            {posts.length > 0 ? (
              <Text style={styles.seeAll}>{posts.length} bài</Text>
            ) : null}
          </View>

          {loadingPosts ? (
            <ActivityIndicator color="#198762" style={{ marginVertical: 20 }} />
          ) : posts.length > 0 ? (
            posts.map((post, index) => {
              const dateLabel = formatPostDate(post.createdAt);
              const photoCount =
                post.imageUrls?.filter(Boolean).length ||
                (post.imageUrl ? 1 : 0);
              return (
                <View
                  key={post.id}
                  style={[
                    styles.postRow,
                    index < posts.length - 1 && styles.postDivider,
                  ]}
                >
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => openPostDetails(post.id)}
                  >
                    {post.imageUrl ? (
                      <Image
                        source={{ uri: post.imageUrl }}
                        style={styles.postImg}
                      />
                    ) : (
                      <View style={styles.postImg} />
                    )}
                  </TouchableOpacity>
                  <View style={styles.postInfo}>
                    <View style={styles.postTitleRow}>
                      <Text style={styles.postName} numberOfLines={1}>
                        {post.name}
                      </Text>
                      <View style={styles.postRightMeta}>
                        {dateLabel ? (
                          <Text style={styles.postDate}>{dateLabel}</Text>
                        ) : null}
                        <TouchableOpacity
                          style={styles.deletePostBtn}
                          onPress={() => handleDeletePost(post)}
                          disabled={deletingPostId === post.id}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          {deletingPostId === post.id ? (
                            <ActivityIndicator size="small" color="#D9534F" />
                          ) : (
                            <Ionicons
                              name="trash-outline"
                              size={18}
                              color="#D9534F"
                            />
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>
                    {post.category ? (
                      <Text style={styles.postCategory}>{post.category}</Text>
                    ) : null}
                    {photoCount > 1 ? (
                      <TouchableOpacity
                        onPress={() => openPostDetails(post.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Xem ${photoCount} ảnh của ${post.name}`}
                      >
                        <Text style={styles.postPhotoCount}>
                        + {photoCount} ảnh
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                    {post.moderationStatus === "PENDING" ? (
                      <Text style={[styles.modBadge, styles.modPending]}>
                        Đang chờ duyệt
                      </Text>
                    ) : post.moderationStatus === "REJECTED" ? (
                      <Text style={[styles.modBadge, styles.modRejected]}>
                        Không được duyệt
                        {post.moderationNote ? `: ${post.moderationNote}` : ""}
                      </Text>
                    ) : null}
                    {typeof post.price === "number" ? (
                      <Text style={styles.postStat}>
                        {post.price.toLocaleString("vi-VN")}đ
                      </Text>
                    ) : null}
                    {post.rating ? (
                      <Text style={styles.postStat}>{post.rating} ★</Text>
                    ) : null}
                    {post.address ? (
                      <Text style={styles.postAddress} numberOfLines={1}>
                        {post.address}
                      </Text>
                    ) : null}
                  </View>
                </View>
              );
            })
          ) : (
            <Text style={styles.emptyText}>Chưa có bài đăng nào.</Text>
          )}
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
            // "Khu vực mặc định" tạm ẩn: app hiện chỉ phục vụ Quy Nhơn
            {
              icon: "help-circle-outline",
              label: "Hướng dẫn sử dụng FRFS",
              value: "",
              route: "/guide",
            },
            {
              icon: "shield-checkmark-outline",
              label: "Điều khoản & Chính sách",
              value: "",
              route: "/legal",
            },
          ].map((item, idx, arr) => (
            <TouchableOpacity
              key={item.label}
              onPress={() => router.push(item.route as any)}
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
    marginBottom: 14,
  },
  userAvatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: "#2B8A7E",
    justifyContent: "center",
    alignItems: "center",
  },
  userAvatarImg: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: "#EEE",
  },
  userName: { fontSize: 20, fontWeight: "800", color: "#1A1A1A" },
  userHandle: { fontSize: 14, color: "#666", marginTop: 4 },
  infoCard: {
    backgroundColor: "#F9FAF9",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "#E8EFEA",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    gap: 12,
  },
  infoDivider: {
    borderBottomWidth: 1,
    borderBottomColor: "#EFEFEF",
  },
  infoLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  infoLabel: { fontSize: 13, color: "#666", fontWeight: "600" },
  infoValue: {
    fontSize: 13,
    color: "#1A1A1A",
    fontWeight: "600",
    flexShrink: 1,
    textAlign: "right",
  },
  divider: { height: 1, backgroundColor: "#EEEEEE", marginVertical: 18 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 17, fontWeight: "800", color: "#1A1A1A" },
  seeAll: { fontSize: 13, fontWeight: "600", color: "#198762" },
  emptyText: { fontSize: 13, color: "#777", paddingVertical: 8 },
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
    gap: 8,
  },
  postName: { fontSize: 15, fontWeight: "700", color: "#1A1A1A", flex: 1 },
  postDate: { fontSize: 11, color: "#888" },
  postCategory: { fontSize: 12, color: "#666", marginVertical: 3 },
  postPhotoCount: {
    fontSize: 12,
    color: "#198762",
    fontWeight: "600",
    marginTop: 3,
  },
  modBadge: {
    alignSelf: "flex-start",
    fontSize: 11,
    fontWeight: "700",
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 10,
    overflow: "hidden",
    marginBottom: 3,
  },
  modPending: { backgroundColor: "#FEF3C7", color: "#B45309" },
  modRejected: { backgroundColor: "#FEE2E2", color: "#B91C1C" },
  postStat: { fontSize: 12, fontWeight: "600", color: "#198762", marginTop: 1 },
  postAddress: { fontSize: 12, color: "#777", marginTop: 3 },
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
  postRightMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  deletePostBtn: {
    padding: 4,
    borderRadius: 8,
    backgroundColor: "#FDF2F2",
  },
});
