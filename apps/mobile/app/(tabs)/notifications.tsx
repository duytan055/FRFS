import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  NotificationItem,
} from "../../src/services/foodApi";

interface Props {
  onOpenPost?: (postId: string) => void;
  onUnreadCountChange?: (count: number) => void;
}

const AVATAR_PALETTE = ["#E6F4EF", "#FFF4CC", "#E8EEF5", "#FCE7F3"];

function formatRelativeTime(isoDate: string): string {
  const timeMs = new Date(isoDate).getTime();
  if (!Number.isFinite(timeMs)) return "";

  const diffSec = Math.max(0, Math.floor((Date.now() - timeMs) / 1000));
  if (diffSec < 60) return "Vừa xong";

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;

  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;

  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay} ngày trước`;

  const diffMonth = Math.floor(diffDay / 30);
  return `${diffMonth} tháng trước`;
}

export default function NotificationsScreen({
  onOpenPost,
  onUnreadCountChange,
}: Props) {
  const router = useRouter();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [markingAll, setMarkingAll] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const syncUnread = useCallback(
    (count: number) => {
      setUnreadCount(count);
      onUnreadCountChange?.(count);
    },
    [onUnreadCountChange],
  );

  const loadNotifications = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);

      try {
        const res = await fetchNotifications();
        setItems(res.notifications);
        syncUnread(res.unreadCount);
      } catch (err: any) {
        setErrorMsg(err?.message || "Không tải được danh sách thông báo.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [syncUnread],
  );

  useEffect(() => {
    void loadNotifications(false);
  }, [loadNotifications]);

  const handlePressItem = async (item: NotificationItem) => {
    if (!item.isRead) {
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
      );
      syncUnread(Math.max(0, unreadCount - 1));
      if (await markNotificationRead(item.id)) return;
    }

    // Bài / đánh giá bị từ chối không hiển thị công khai nên chỉ hiện nội dung thông báo
    if (item.type?.endsWith("_REJECTED")) {
      Alert.alert("Kết quả kiểm duyệt", item.message);
      return;
    }

    if (onOpenPost) {
      onOpenPost(item.postId);
      return;
    }

    if (item.postId) {
      router.push({
        pathname: "/",
        params: {
          openPostId: item.postId,
          navTs: String(Date.now()),
        },
      });
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      if (await markAllNotificationsRead()) return;
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      syncUnread(0);
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Thông báo</Text>
          <Text style={styles.subtitle}>
            {unreadCount > 0
              ? `${unreadCount} thông báo chưa đọc`
              : "Tất cả thông báo đã được đọc"}
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.markAllBtn,
            (unreadCount === 0 || markingAll) && styles.disabledBtn,
          ]}
          disabled={unreadCount === 0 || markingAll}
          onPress={() => void handleMarkAllRead()}
          activeOpacity={0.75}
        >
          {markingAll ? (
            <ActivityIndicator size="small" color="#198762" />
          ) : (
            <Text style={styles.markAllText}>Đọc tất cả</Text>
          )}
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#198762" />
          <Text style={styles.stateText}>Đang tải thông báo...</Text>
        </View>
      ) : errorMsg ? (
        <View style={styles.centerState}>
          <Text style={styles.errorText}>{errorMsg}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => void loadNotifications(false)}
          >
            <Text style={styles.retryText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingTop: 6, paddingBottom: 110 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadNotifications(true)}
              tintColor="#198762"
            />
          }
          ListEmptyComponent={
            <View style={styles.centerState}>
              <Ionicons
                name="notifications-off-outline"
                size={38}
                color="#9CA3AF"
              />
              <Text style={styles.stateText}>Chưa có thông báo nào.</Text>
            </View>
          }
          renderItem={({ item, index }) => {
            const bgColor = AVATAR_PALETTE[index % AVATAR_PALETTE.length];
            const actorLabel = item.actorName || "Người dùng";
            const isStar = item.type === "REVIEW_RATING";

            return (
              <TouchableOpacity
                style={[styles.row, !item.isRead && styles.rowUnread]}
                activeOpacity={0.75}
                onPress={() => void handlePressItem(item)}
              >
                <View style={[styles.avatar, { backgroundColor: bgColor }]}>
                  <Ionicons
                    name={isStar ? "star-outline" : "chatbubble-outline"}
                    size={26}
                    color="#198762"
                  />
                </View>

                <View style={styles.content}>
                  <Text style={styles.text}>
                    <Text style={styles.bold}>{actorLabel}</Text>{" "}
                    {item.message.startsWith(actorLabel)
                      ? item.message.slice(actorLabel.length).trim()
                      : item.message}
                  </Text>
                  <Text style={styles.time}>
                    {formatRelativeTime(item.createdAt)}
                  </Text>
                </View>

                {!item.isRead && <View style={styles.unreadDot} />}
              </TouchableOpacity>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF", paddingHorizontal: 22 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    marginBottom: 16,
  },
  title: { fontSize: 26, fontWeight: "800", color: "#1A1A1A" },
  subtitle: { fontSize: 12, color: "#777", marginTop: 2 },
  markAllBtn: {
    backgroundColor: "#E6F4EF",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  disabledBtn: { opacity: 0.45 },
  markAllText: { fontSize: 13, fontWeight: "700", color: "#198762" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 16,
    marginBottom: 10,
    gap: 14,
  },
  rowUnread: {
    backgroundColor: "#F2FAF7",
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
  },
  content: { flex: 1 },
  text: { fontSize: 15, color: "#1A1A1A", lineHeight: 21 },
  bold: { fontWeight: "700" },
  time: { fontSize: 12, color: "#888", marginTop: 4 },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#198762",
  },
  centerState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 56,
    gap: 10,
  },
  stateText: { fontSize: 13, color: "#777", textAlign: "center" },
  errorText: { fontSize: 13, color: "#DC2626", textAlign: "center" },
  retryBtn: {
    backgroundColor: "#198762",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  retryText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
});
