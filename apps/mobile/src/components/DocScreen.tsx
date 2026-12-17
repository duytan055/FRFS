import React from "react";
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

export type DocSection = {
  title: string;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  paragraphs?: string[];
  bullets?: string[];
};

type Props = {
  title: string;
  intro?: string;
  updatedAt?: string;
  sections: DocSection[];
  /** Nội dung chèn giữa header và các mục (ví dụ thanh chuyển tab) */
  top?: React.ReactNode;
};

/** Màn hình văn bản tĩnh dùng chung: Điều khoản, Chính sách, Hướng dẫn */
export function DocScreen({ title, intro, updatedAt, sections, top }: Props) {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
          style={styles.backBtn}
          accessibilityLabel="Quay lại"
        >
          <Ionicons name="chevron-back" size={24} color="#1A1A1A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        <View style={{ width: 32 }} />
      </View>

      {top}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {intro ? <Text style={styles.intro}>{intro}</Text> : null}
        {updatedAt ? (
          <Text style={styles.updated}>Cập nhật lần cuối: {updatedAt}</Text>
        ) : null}

        {sections.map((s, i) => (
          <View key={s.title} style={styles.card}>
            <View style={styles.cardHead}>
              {s.icon ? (
                <View style={styles.iconBg}>
                  <Ionicons name={s.icon} size={18} color="#198762" />
                </View>
              ) : (
                <Text style={styles.num}>{i + 1}.</Text>
              )}
              <Text style={styles.cardTitle}>{s.title}</Text>
            </View>
            {s.paragraphs?.map((p, idx) => (
              <Text key={idx} style={styles.para}>
                {p}
              </Text>
            ))}
            {s.bullets?.map((b, idx) => (
              <View key={idx} style={styles.bulletRow}>
                <Text style={styles.bulletDot}>•</Text>
                <Text style={styles.bulletText}>{b}</Text>
              </View>
            ))}
          </View>
        ))}

        <Text style={styles.footer}>© 2026 FRFS Team</Text>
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
  headerTitle: { fontSize: 18, fontWeight: "800", color: "#1A1A1A", flex: 1, textAlign: "center" },
  scroll: { paddingBottom: 48, paddingTop: 6 },
  intro: { fontSize: 14, lineHeight: 21, color: "#444", marginBottom: 6 },
  updated: { fontSize: 12, color: "#999", marginBottom: 14 },
  card: {
    backgroundColor: "#F6F8F7",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  cardHead: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  iconBg: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#E3F2EC",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  num: { fontSize: 15, fontWeight: "800", color: "#198762", marginRight: 6 },
  cardTitle: { fontSize: 15, fontWeight: "800", color: "#1A1A1A", flex: 1 },
  para: { fontSize: 14, lineHeight: 21, color: "#333", marginBottom: 6 },
  bulletRow: { flexDirection: "row", marginBottom: 5, paddingRight: 4 },
  bulletDot: { fontSize: 14, lineHeight: 21, color: "#198762", width: 16 },
  bulletText: { fontSize: 14, lineHeight: 21, color: "#333", flex: 1 },
  footer: { textAlign: "center", fontSize: 12, color: "#999", marginTop: 16 },
});
