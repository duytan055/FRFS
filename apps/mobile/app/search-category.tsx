import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { CATEGORIES, FOOD_ITEMS } from "../src/constants/foodData";

export default function SearchCategoryScreen() {
  const router = useRouter();
  const { category } = useLocalSearchParams<{ category?: string }>();
  const [selectedCat, setSelectedCat] = useState(category || "Hải sản");
  const [keyword, setKeyword] = useState("");

  const filteredList = FOOD_ITEMS.filter((item) => {
    const matchCat = item.category === selectedCat;
    const matchText = item.name.toLowerCase().includes(keyword.toLowerCase());
    return matchCat && matchText;
  });

  // Nếu danh mục chưa có đủ món mẫu thì hiển thị thêm món gợi ý để giao diện luôn đầy đặn
  const displayList =
    filteredList.length > 0
      ? filteredList
      : FOOD_ITEMS.filter((i) =>
          i.name.toLowerCase().includes(keyword.toLowerCase()),
        ).slice(0, 3);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color="#1A1A1A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Danh mục phổ biến</Text>
      </View>

      {/* Thanh tìm kiếm nền xám nhạt */}
      <View style={styles.searchBar}>
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm kiếm món ăn...."
          placeholderTextColor="#777"
          value={keyword}
          onChangeText={setKeyword}
        />
        <Ionicons name="search-outline" size={22} color="#1A1A1A" />
      </View>

      {/* Dãy 5 pill danh mục phổ biến */}
      <View style={styles.catRow}>
        {CATEGORIES.map((cat) => {
          const active = selectedCat === cat.id;
          return (
            <TouchableOpacity
              key={cat.id}
              style={[styles.catPill, active && styles.catPillActive]}
              onPress={() => setSelectedCat(cat.id)}
              activeOpacity={0.8}
            >
              <Text style={styles.catEmoji}>{cat.icon}</Text>
              <Text style={[styles.catLabel, active && styles.catLabelActive]}>
                {cat.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Tiêu đề danh mục đang chọn */}
      <Text style={styles.sectionTitle}>{selectedCat}</Text>

      {/* Danh sách Card ảnh ngang */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
      >
        {displayList.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={styles.card}
            activeOpacity={0.88}
            onPress={() =>
              router.push({ pathname: "/food-detail", params: { id: item.id } })
            }
          >
            <Image source={{ uri: item.image }} style={styles.cardImage} />
            <View style={styles.cardOverlay}>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <View style={styles.starRow}>
                {Array.from({ length: item.rating }).map((_, idx) => (
                  <Ionicons key={idx} name="star" size={13} color="#FFD233" />
                ))}
              </View>
            </View>
          </TouchableOpacity>
        ))}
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
    paddingVertical: 10,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: "800", color: "#1A1A1A" },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EAEAEA",
    borderRadius: 24,
    height: 44,
    paddingHorizontal: 18,
    marginVertical: 10,
  },
  searchInput: { flex: 1, fontSize: 14, color: "#1A1A1A" },
  catRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 6,
    marginVertical: 8,
  },
  catPill: {
    flex: 1,
    backgroundColor: "#E8F3EE",
    borderRadius: 16,
    paddingVertical: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "transparent",
  },
  catPillActive: {
    borderColor: "#198762",
    backgroundColor: "#DDF0E8",
  },
  catEmoji: { fontSize: 16, marginBottom: 2 },
  catLabel: { fontSize: 10, fontWeight: "600", color: "#444" },
  catLabelActive: { color: "#198762", fontWeight: "800" },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1A1A1A",
    marginTop: 12,
    marginBottom: 12,
  },
  listContent: { paddingBottom: 40, gap: 16 },
  card: {
    height: 135,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: "#EEE",
  },
  cardImage: { width: "100%", height: "100%" },
  cardOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: 14,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  cardTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 4,
  },
  starRow: { flexDirection: "row", gap: 3 },
});
