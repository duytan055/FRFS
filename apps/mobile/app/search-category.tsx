import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { fetchAllFoodPosts, FoodPostItem } from "../src/services/foodApi";

const CATEGORY_TABS = [
  { key: "Hải sản", label: "Hải sản", emoji: "🦐" },
  { key: "Món nước", label: "Món nước", emoji: "🍜" },
  { key: "Ăn vặt", label: "Ăn vặt", emoji: "🍢" },
  { key: "Đặc sản", label: "Đặc sản", emoji: "🥘" },
  { key: "Đồ uống", label: "Đồ uống", emoji: "🥤" },
];

type FoodPostWithAliases = FoodPostItem & {
  _id?: string;
  postId?: string;
};

function getPostId(item: FoodPostWithAliases): string {
  return String(item?.id || item?._id || item?.postId || "").trim();
}

function normalizeCategory(value?: string): string {
  const clean = (value || "").trim();
  const matched = CATEGORY_TABS.find(
    (c) => c.key.toLowerCase() === clean.toLowerCase(),
  );
  return matched ? matched.key : "Hải sản";
}

export default function SearchCategoryScreen() {
  const router = useRouter();
  const { category } = useLocalSearchParams<{ category?: string }>();

  const [selectedCat, setSelectedCat] = useState<string>(() =>
    normalizeCategory(category),
  );
  const [keyword, setKeyword] = useState<string>("");
  const [posts, setPosts] = useState<FoodPostItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (category) {
      setSelectedCat(normalizeCategory(category));
    }
  }, [category]);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAllFoodPosts();
      setPosts(data);
    } catch (error) {
      console.log("[SearchCategoryScreen] Không tải được món ăn:", error);
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  }, [router]);

  const handlePressFood = useCallback(
    (item: FoodPostItem) => {
      const postId = getPostId(item as FoodPostWithAliases);
      if (!postId) return;

      router.push({
        pathname: "/food-detail",
        params: { id: postId },
      });
    },
    [router],
  );

  const displayList = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    const byKeyword = (item: FoodPostItem) => {
      if (!q) return true;
      const hay =
        `${item.name} ${item.category || ""} ${item.address || ""}`.toLowerCase();
      return hay.includes(q);
    };

    return posts.filter((item) => {
      const itemCat = (item.category || "").trim().toLowerCase();
      const matchCat = itemCat === selectedCat.toLowerCase();
      return matchCat && byKeyword(item);
    });
  }, [posts, selectedCat, keyword]);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backBtn}>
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
          onChangeText={(text) => setKeyword(text.slice(0, 100))}
          maxLength={100}
          returnKeyType="search"
        />
        {keyword.length > 0 && (
          <TouchableOpacity
            onPress={() => setKeyword("")}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close-circle" size={18} color="#777" />
          </TouchableOpacity>
        )}
        <Ionicons name="search-outline" size={22} color="#1A1A1A" />
      </View>

      {/* Thanh chọn thể loại phía trên */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.catScrollContent}
        style={styles.catScroll}
      >
        {CATEGORY_TABS.map((cat) => {
          const active = selectedCat === cat.key;
          return (
            <TouchableOpacity
              key={cat.key}
              style={[styles.catPill, active && styles.catPillActive]}
              onPress={() => setSelectedCat(cat.key)}
              activeOpacity={0.82}
            >
              <Text style={styles.catEmoji}>{cat.emoji}</Text>
              <Text style={[styles.catLabel, active && styles.catLabelActive]}>
                {cat.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Tiêu đề danh mục đang chọn */}
      <Text style={styles.sectionTitle}>{selectedCat}</Text>

      {/* Danh sách Card ảnh ngang */}
      {loading ? (
        <ActivityIndicator
          size="small"
          color="#198762"
          style={{ marginTop: 24 }}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
        >
          {displayList.length === 0 ? (
            <Text style={styles.emptyText}>
              {keyword.trim()
                ? `Không tìm thấy món ăn phù hợp với "${keyword.trim()}".`
                : `Chưa có món ăn nào thuộc danh mục ${selectedCat}.`}
            </Text>
          ) : (
            displayList.map((item, index) => {
              const postId = getPostId(item as FoodPostWithAliases);
              const starCount = Math.max(
                1,
                Math.min(5, Math.round(Number(item.rating ?? 5))),
              );
              return (
                <TouchableOpacity
                  key={postId || `${item.name}-${index}`}
                  style={styles.card}
                  activeOpacity={0.88}
                  onPress={() => handlePressFood(item)}
                >
                  {!!item.imageUrl && (
                    <Image
                      source={{ uri: item.imageUrl }}
                      style={styles.cardImage}
                    />
                  )}
                  <View style={styles.cardOverlay}>
                    <Text style={styles.cardTitle}>{item.name}</Text>
                    <View style={styles.starRow}>
                      {Array.from({ length: starCount }).map((_, idx) => (
                        <Ionicons
                          key={idx}
                          name="star"
                          size={13}
                          color="#FFD233"
                        />
                      ))}
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}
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
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, color: "#1A1A1A" },
  catScroll: { maxHeight: 74, marginVertical: 6 },
  catScrollContent: { gap: 8, paddingRight: 8, alignItems: "center" },
  catPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F2F7F5",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: "#E2ECE8",
  },
  catPillActive: {
    borderColor: "#198762",
    backgroundColor: "#E2F3EC",
  },
  catEmoji: { fontSize: 16 },
  catLabel: { fontSize: 13, fontWeight: "600", color: "#374151" },
  catLabelActive: { color: "#198762", fontWeight: "700" },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1A1A1A",
    marginTop: 10,
    marginBottom: 12,
  },
  emptyText: { fontSize: 14, color: "#777", paddingVertical: 12 },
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
