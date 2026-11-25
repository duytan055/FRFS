import React from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

const NOTIFICATIONS = [
  {
    id: "1",
    user: "LvN",
    action: "đã thích comment của bạn",
    time: "30 phút",
    bg: "#E6F4EF",
  },
  {
    id: "2",
    user: "NgVC",
    action: "đã trả lời bình luận của bạn",
    time: "1 ngày trước",
    bg: "#FFF4CC",
  },
  {
    id: "3",
    user: "iiamT",
    action: "đã thích bình luận của bạn",
    time: "2 tháng trước",
    bg: "#E8EEF5",
  },
  {
    id: "4",
    user: "iiamT",
    action: "đã trả lời bình luận của bạn",
    time: "2 tháng trước",
    bg: "#E8EEF5",
  },
];

export default function NotificationsScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Thông báo</Text>
        <TouchableOpacity>
          <Ionicons name="settings-outline" size={26} color="#1A1A1A" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={NOTIFICATIONS}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingTop: 10, paddingBottom: 110 }}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.row} activeOpacity={0.7}>
            <View style={[styles.avatar, { backgroundColor: item.bg }]}>
              <Ionicons name="person-outline" size={28} color="#198762" />
            </View>
            <View style={styles.content}>
              <Text style={styles.text}>
                <Text style={styles.bold}>{item.user}</Text> {item.action}
              </Text>
              <Text style={styles.time}>{item.time}</Text>
            </View>
          </TouchableOpacity>
        )}
      />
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
    marginBottom: 18,
  },
  title: { fontSize: 26, fontWeight: "800", color: "#1A1A1A" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 22,
    gap: 14,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
  },
  content: { flex: 1 },
  text: { fontSize: 15, color: "#1A1A1A", lineHeight: 21 },
  bold: { fontWeight: "700" },
  time: { fontSize: 12, color: "#888", marginTop: 4 },
});
