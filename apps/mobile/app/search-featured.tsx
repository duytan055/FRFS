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
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { FOOD_ITEMS } from "../src/constants/foodData";

const SORT_TABS = ["Lượt thích", "Khoảng cách", "Đánh giá", "HOT"] as const;

export default function SearchFeaturedScreen() {
  const router = useRouter();
  const [keyword, setKeyword] = useState("");
  const [activeTab, setActiveTab] = useState<(typeof SORT_TABS)[number]>("HOT");

  const featuredItems = FOOD_ITEMS.filter((item) =>
    item.name.toLowerCase().includes(keyword.toLowerCase()),
  ).sort((a, b) => {
    if (activeTab === "Lượt thích") return b.likesNum - a.likesNum;
    if (activeTab === "Khoảng cách") return a.distanceKm - b.distanceKm;
    if (activeTab === "Đánh giá") return b.rating - a.rating;
    return (b.isHot ? 1 : 0) - (a.isHot ? 1 : 0);
  });

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color="#1A1A1A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Món ăn nổi bật</Text>
      </View>

      {/* Thanh tìm kiếm nền đen */}
      <View style={styles.darkSearchBar}>
        <TextInput
          style={styles.darkSearchInput}
          placeholder="Tìm kiếm món ăn...."
          placeholderTextColor="#AAAAAA"
          value={keyword}
          onChangeText={setKeyword}
        />
        <Ionicons name="search-outline" size={22} color="#FFFFFF" />
      </View>

      {/* 4 Chip lọc */}
      <View style={styles.filterRow}>
        {SORT_TABS.map((tab) => {
          const isActive = activeTab === tab;
          return (
            <TouchableOpacity
              key={tab}
              style={[styles.filterChip, isActive && styles.filterChipActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text
                style={[styles.filterText, isActive && styles.filterTextActive]}
              >
                {tab}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Danh sách món ăn */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
      >
        {featuredItems.map((item, index) => (
          <TouchableOpacity
            key={item.id}
            style={[
              styles.foodRow,
              index < featuredItems.length - 1 && styles.rowDivider,
            ]}
            activeOpacity={0.8}
            onPress={() =>
              router.push({ pathname: "/food-detail", params: { id: item.id } })
            }
          >
            <Image source={{ uri: item.image }} style={styles.foodThumb} />

            <View style={styles.foodInfo}>
              <Text style={styles.foodName}>{item.name}</Text>
              <Text style={styles.foodCat}>{item.category}</Text>
              <Text style={styles.foodLikes}>{item.likesText}</Text>
            </View>

            {index === 0 && <Text style={styles.fireIcon}>🔥</Text>}
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Nút Home ở đáy màn hình */}
      <TouchableOpacity
        style={styles.bottomHomeBtn}
        onPress={() => router.replace("/(tabs)")}
      >
        <Ionicons name="home-outline" size={26} color="#198762" />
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
    paddingVertical: 10,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: "800", color: "#1A1A1A" },
  darkSearchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1E1E1E",
    borderRadius: 24,
    height: 46,
    paddingHorizontal: 18,
    marginVertical: 10,
  },
  darkSearchInput: { flex: 1, fontSize: 14, color: "#FFFFFF" },
  filterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
    marginVertical: 8,
  },
  filterChip: {
    flex: 1,
    backgroundColor: "#E8F3EE",
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: "center",
  },
  filterChipActive: {
    backgroundColor: "#C5E6D8",
  },
  filterText: { fontSize: 11, fontWeight: "600", color: "#4B6B5E" },
  filterTextActive: { color: "#198762", fontWeight: "800" },
  listContent: { paddingTop: 8, paddingBottom: 70 },
  foodRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    gap: 14,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: "#EEEEEE",
  },
  foodThumb: {
    width: 72,
    height: 64,
    borderRadius: 14,
    backgroundColor: "#EEE",
  },
  foodInfo: { flex: 1 },
  foodName: { fontSize: 15, fontWeight: "800", color: "#1A1A1A" },
  foodCat: { fontSize: 12, color: "#777", marginVertical: 2 },
  foodLikes: { fontSize: 12, fontWeight: "600", color: "#198762" },
  fireIcon: { fontSize: 28 },
  bottomHomeBtn: {
    alignSelf: "center",
    paddingVertical: 10,
  },
});
