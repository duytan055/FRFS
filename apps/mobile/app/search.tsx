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

const INITIAL_HISTORY = [
  "Bánh xèo tôm nhảy",
  "Bún chả cá",
  "Hải sản Quy Nhơn",
  "Bún đậu mắm tôm",
];

const CATEGORIES = [
  { id: "1", name: "Hải sản", emoji: "🦐" },
  { id: "2", name: "Món nước", emoji: "🍜" },
  { id: "3", name: "Ăn vặt", emoji: "🍢" },
  { id: "4", name: "Đặc sản", emoji: "🥘" },
  { id: "5", name: "Đồ uống", emoji: "🥤" },
];

const FEATURED_FOODS = [
  {
    id: "nb-1",
    name: "Bánh xèo tôm nhảy",
    sub: "Đặc sản Quy Nhơn",
    likes: "1.2k lượt yêu thích",
    image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=300",
  },
  {
    id: "nb-2",
    name: "Bún chả cá",
    sub: "Món nước",
    likes: "540 lượt thích",
    image: "https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?w=300",
  },
];

export default function SearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [history, setHistory] = useState(INITIAL_HISTORY);

  const removeHistoryItem = (item: string) => {
    setHistory(history.filter((h) => h !== item));
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
          >
            <Ionicons name="chevron-back" size={26} color="#1A1A1A" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Search</Text>
        </View>

        {/* Thanh tìm kiếm */}
        <View style={styles.searchBox}>
          <TextInput
            style={styles.input}
            placeholder="Tìm kiếm món ăn...."
            placeholderTextColor="#888"
            value={query}
            onChangeText={setQuery}
            autoFocus
          />
          <Ionicons name="search" size={24} color="#1A1A1A" />
        </View>

        {/* Tìm kiếm gần đây */}
        {history.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Tìm kiếm gần đây</Text>
              <TouchableOpacity onPress={() => setHistory([])}>
                <Text style={styles.greenLink}>Xóa tất cả</Text>
              </TouchableOpacity>
            </View>
            {history.map((item) => (
              <View key={item} style={styles.historyRow}>
                <TouchableOpacity
                  onPress={() => setQuery(item)}
                  style={{ flex: 1 }}
                >
                  <Text style={styles.historyText}>{item}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => removeHistoryItem(item)}>
                  <Ionicons name="close" size={18} color="#777" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        <View style={styles.divider} />

        {/* Danh mục phổ biến */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Danh mục phổ biến</Text>
            <TouchableOpacity
              onPress={() =>
                router.push({
                  pathname: "/search-category",
                  params: { category: "Hải sản" },
                })
              }
            >
              <Text style={styles.greenLink}>Xem tất cả</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.catGrid}>
            {CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                style={styles.catCard}
                onPress={() =>
                  router.push({
                    pathname: "/search-category",
                    params: { category: cat.name },
                  })
                }
              >
                <Text style={styles.catEmoji}>{cat.emoji}</Text>
                <Text style={styles.catName}>{cat.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.divider} />

        {/* Món ăn nổi bật */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Món ăn nổi bật</Text>
            <TouchableOpacity onPress={() => router.push("/search-featured")}>
              <Text style={styles.greenLink}>Xem thêm</Text>
            </TouchableOpacity>
          </View>
          {FEATURED_FOODS.map((food) => (
            <TouchableOpacity
              key={food.id}
              style={styles.foodRow}
              onPress={() =>
                router.push({
                  pathname: "/food-detail",
                  params: { id: food.id },
                })
              }
            >
              <Image source={{ uri: food.image }} style={styles.foodImg} />
              <View style={styles.foodInfo}>
                <Text style={styles.foodName}>{food.name}</Text>
                <Text style={styles.foodSub}>{food.sub}</Text>
                <Text style={styles.foodLikes}>{food.likes}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  scroll: { padding: 20, paddingBottom: 40 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 22, fontWeight: "800", color: "#1A1A1A" },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#D6D6D6",
    borderRadius: 26,
    paddingHorizontal: 18,
    height: 48,
    marginBottom: 20,
  },
  input: { flex: 1, fontSize: 15, color: "#1A1A1A" },
  section: { marginVertical: 4 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 17, fontWeight: "700", color: "#1A1A1A" },
  greenLink: { fontSize: 13, fontWeight: "600", color: "#198762" },
  historyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    paddingLeft: 8,
  },
  historyText: { fontSize: 14, color: "#555" },
  divider: { height: 1, backgroundColor: "#EEEEEE", marginVertical: 16 },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  catCard: {
    width: "30%",
    backgroundColor: "#E8F5F0",
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  catEmoji: { fontSize: 26, marginBottom: 6 },
  catName: { fontSize: 13, fontWeight: "600", color: "#1A1A1A" },
  foodRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    gap: 14,
  },
  foodImg: { width: 88, height: 74, borderRadius: 14, backgroundColor: "#EEE" },
  foodInfo: { flex: 1 },
  foodName: { fontSize: 15, fontWeight: "700", color: "#1A1A1A" },
  foodSub: { fontSize: 13, color: "#666", marginVertical: 3 },
  foodLikes: { fontSize: 13, fontWeight: "600", color: "#198762" },
});
