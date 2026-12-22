import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  addSearchHistory5Days,
  clearSearchHistory5Days,
  loadSearchHistory5Days,
  removeSearchHistory5Days,
} from "../src/utils/searchHistory";
import {
  fetchRankedFoodPosts,
  RankedFoodPostItem,
} from "../src/services/foodApi";

const CATEGORIES = [
  { id: "1", name: "Hải sản", emoji: "🦐" },
  { id: "2", name: "Món nước", emoji: "🍜" },
  { id: "3", name: "Ăn vặt", emoji: "🍢" },
  { id: "4", name: "Đặc sản", emoji: "🥘" },
  { id: "5", name: "Đồ uống", emoji: "🥤" },
];

export default function SearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [topFeatured, setTopFeatured] = useState<RankedFoodPostItem[]>([]);
  const [loadingFeatured, setLoadingFeatured] = useState<boolean>(true);

  const refreshHistory = useCallback(async () => {
    const list = await loadSearchHistory5Days();
    setHistory(list);
  }, []);

  const loadTopRankingFoods = useCallback(async () => {
    setLoadingFeatured(true);
    try {
      const ranked = await fetchRankedFoodPosts();
      setTopFeatured(ranked.slice(0, 2));
    } catch (error) {
      console.log("[SearchScreen] Không tải được món xếp hạng:", error);
      setTopFeatured([]);
    } finally {
      setLoadingFeatured(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refreshHistory();
    }, [refreshHistory]),
  );

  useEffect(() => {
    void loadTopRankingFoods();
  }, [loadTopRankingFoods]);

  const submitSearch = async (rawText: string) => {
    const clean = rawText.trim().slice(0, 100);
    if (!clean) {
      Alert.alert("Nhập từ khóa", "Vui lòng nhập từ khóa cần tìm.");
      return;
    }

    const updated = await addSearchHistory5Days(clean);
    setHistory(updated);

    router.push({
      pathname: "/(tabs)",
      params: {
        searchQuery: clean,
        navTs: String(Date.now()),
      },
    });
  };

  const handleRemoveHistoryItem = async (item: string) => {
    const updated = await removeSearchHistory5Days(item);
    setHistory(updated);
  };

  const handleClearAll = async () => {
    await clearSearchHistory5Days();
    setHistory([]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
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
            onChangeText={(text) => setQuery(text.slice(0, 100))}
            maxLength={100}
            returnKeyType="search"
            onSubmitEditing={() => void submitSearch(query)}
            autoFocus
          />
          {query.length > 0 && (
            <TouchableOpacity
              onPress={() => setQuery("")}
              style={styles.clearInputBtn}
              activeOpacity={0.75}
            >
              <Ionicons name="close-circle" size={18} color="#999" />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => void submitSearch(query)}
            activeOpacity={0.75}
          >
            <Ionicons name="search" size={24} color="#1A1A1A" />
          </TouchableOpacity>
        </View>

        {/* Lịch sử tìm kiếm (5 ngày) */}
        {history.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Tìm kiếm gần đây</Text>
              <TouchableOpacity onPress={() => void handleClearAll()}>
                <Text style={styles.greenLink}>Xóa tất cả</Text>
              </TouchableOpacity>
            </View>
            {history.map((item) => (
              <View key={item} style={styles.historyRow}>
                <TouchableOpacity
                  onPress={() => {
                    setQuery(item.slice(0, 100));
                    void submitSearch(item);
                  }}
                  style={styles.historyLabelWrap}
                >
                  <Ionicons name="time-outline" size={16} color="#777" />
                  <Text style={styles.historyText}>{item}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => void handleRemoveHistoryItem(item)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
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
                  params: { category: CATEGORIES[0].name },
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
            <TouchableOpacity
              onPress={() =>
                router.push({
                  pathname: "/(tabs)/two",
                  params: {
                    featured: "1",
                    navTs: String(Date.now()),
                  },
                })
              }
            >
              <Text style={styles.greenLink}>Xem thêm</Text>
            </TouchableOpacity>
          </View>

          {loadingFeatured ? (
            <ActivityIndicator
              size="small"
              color="#198762"
              style={{ marginVertical: 12 }}
            />
          ) : topFeatured.length === 0 ? (
            <Text style={styles.emptyText}>Chưa có món nổi bật.</Text>
          ) : (
            topFeatured.map((food) => (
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
                {!!food.imageUrl && (
                  <Image
                    source={{ uri: food.imageUrl }}
                    style={styles.foodImg}
                  />
                )}
                <View style={styles.foodInfo}>
                  <Text style={styles.foodName}>{food.name}</Text>
                  <Text style={styles.foodSub}>
                    {food.category || food.address}
                  </Text>
                  <Text style={styles.foodLikes}>
                    ★ {Number(food.avgRating ?? food.rating ?? 0).toFixed(1)} ·{" "}
                    {Number(food.reviewCount ?? 0)} đánh giá
                  </Text>
                </View>
              </TouchableOpacity>
            ))
          )}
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
    gap: 6,
  },
  input: { flex: 1, fontSize: 15, color: "#1A1A1A" },
  clearInputBtn: { padding: 2 },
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
    paddingLeft: 4,
  },
  historyLabelWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  historyText: { fontSize: 14, color: "#555" },
  emptyText: { fontSize: 13, color: "#777", paddingVertical: 8 },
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
