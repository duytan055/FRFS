import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Switch,
  StyleSheet,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";

const NOTIF_PREFS_KEY = "@frfs_notification_prefs";

export default function NotificationSettingsScreen() {
  const router = useRouter();
  const [likesAndComments, setLikesAndComments] = useState(true);
  const [nearbyPlaces, setNearbyPlaces] = useState(true);
  const [promotions, setPromotions] = useState(false);
  const [soundAndVibrate, setSoundAndVibrate] = useState(true);

  useEffect(() => {
    const loadPrefs = async () => {
      try {
        const raw = await AsyncStorage.getItem(NOTIF_PREFS_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (typeof parsed.likesAndComments === "boolean")
          setLikesAndComments(parsed.likesAndComments);
        if (typeof parsed.nearbyPlaces === "boolean")
          setNearbyPlaces(parsed.nearbyPlaces);
        if (typeof parsed.promotions === "boolean")
          setPromotions(parsed.promotions);
        if (typeof parsed.soundAndVibrate === "boolean")
          setSoundAndVibrate(parsed.soundAndVibrate);
      } catch {
        // Giữ giá trị mặc định nếu lỗi đọc
      }
    };
    loadPrefs();
  }, []);

  const handleSave = async () => {
    try {
      await AsyncStorage.setItem(
        NOTIF_PREFS_KEY,
        JSON.stringify({
          likesAndComments,
          nearbyPlaces,
          promotions,
          soundAndVibrate,
        }),
      );
      Alert.alert("Thành công", "Đã lưu cài đặt thông báo.");
    } catch {
      Alert.alert("Lỗi", "Không thể lưu cài đặt thông báo lúc này.");
    }
  };

  const items = [
    {
      title: "Lượt thích & Bình luận",
      sub: "Thông báo khi có người thích hoặc trả lời đánh giá của bạn",
      value: likesAndComments,
      setter: setLikesAndComments,
    },
    {
      title: "Quán ngon mới gần bạn",
      sub: "Gợi ý địa điểm ăn uống nổi bật tại khu vực Quy Nhơn",
      value: nearbyPlaces,
      setter: setNearbyPlaces,
    },
    {
      title: "Ưu đãi & Sự kiện ẩm thực",
      sub: "Nhận thông tin khuyến mãi từ các quán ăn đối tác",
      value: promotions,
      setter: setPromotions,
    },
    {
      title: "Âm thanh & Rung",
      sub: "Phát âm báo khi có thông báo mới gửi đến",
      value: soundAndVibrate,
      setter: setSoundAndVibrate,
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color="#1A1A1A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Thông báo</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {items.map((item, idx) => (
          <View
            key={item.title}
            style={[styles.row, idx < items.length - 1 && styles.rowDivider]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{item.title}</Text>
              <Text style={styles.rowSub}>{item.sub}</Text>
            </View>
            <Switch
              value={item.value}
              onValueChange={item.setter}
              trackColor={{ false: "#D0D0D0", true: "#198762" }}
              thumbColor="#FFFFFF"
            />
          </View>
        ))}

        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Text style={styles.saveBtnText}>Lưu</Text>
        </TouchableOpacity>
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
  scroll: { paddingBottom: 40, paddingTop: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    gap: 14,
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: "#F0F0F0" },
  rowTitle: { fontSize: 15, fontWeight: "700", color: "#1A1A1A" },
  rowSub: { fontSize: 12, color: "#777", marginTop: 3, lineHeight: 17 },
  saveBtn: {
    backgroundColor: "#111111",
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 46,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginTop: 32,
  },
  saveBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
});
