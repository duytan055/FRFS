import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Image,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  fetchRankedFoodPosts,
  RankedFoodPostItem,
} from "../../src/services/foodApi";

const FILTER_TABS = ["Tất cả", "Món khô", "Món nước", "Ăn vặt"];

type RankedPostWithAliases = RankedFoodPostItem & {
  _id?: string;
  postId?: string;
};

function getPostId(item: RankedFoodPostItem): string {
  const raw = item as RankedPostWithAliases;
  return String(raw?.id || raw?._id || raw?.postId || "").trim();
}

interface Props {
  onSelectPost?: (post: RankedFoodPostItem) => void;
}

export default function FavoritesScreen({ onSelectPost }: Props) {
  const router = useRouter();
  const [selectedTab, setSelectedTab] = useState("Tất cả");
  const [search, setSearch] = useState("");
  const [rankedList, setRankedList] = useState<RankedFoodPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadRankings = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMsg(null);

    try {
      const data = await fetchRankedFoodPosts();
      setRankedList(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setErrorMsg(
        err?.message || "Không tải được bảng xếp hạng món ăn nổi bật.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadRankings(false);
  }, [loadRankings]);

  const handlePressItem = useCallback(
    (item: RankedFoodPostItem) => {
      if (onSelectPost) {
        onSelectPost(item);
        return;
      }

      const postId = getPostId(item);
      if (!postId) return;

      router.push({
        pathname: "/food-detail",
        params: { id: postId },
      });
    },
    [onSelectPost, router],
  );

  const filtered = rankedList.filter((item) => {
    const itemCat = (item.category || "").toLowerCase();
    const matchTab =
      selectedTab === "Tất cả" ||
      itemCat.includes(selectedTab.toLowerCase()) ||
      (selectedTab === "Món khô" && itemCat.includes("món ăn"));

    const q = search.trim().toLowerCase();
    const matchText =
      !q ||
      item.name.toLowerCase().includes(q) ||
      (item.address || "").toLowerCase().includes(q);

    return matchTab && matchText;
  });

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Món ăn nổi bật</Text>
          <Text style={styles.subtitle}>Xếp hạng theo điểm trung bình</Text>
        </View>
        <Ionicons name="trophy" size={26} color="#198762" />
      </View>

      {/* Ô tìm kiếm đen */}
      <View style={styles.searchBar}>
        <Ionicons name="search" size={20} color="#FFFFFF" />
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm món ăn hoặc địa chỉ..."
          placeholderTextColor="#B0B0B0"
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity
            onPress={() => setSearch("")}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close-circle" size={18} color="#B0B0B0" />
          </TouchableOpacity>
        )}
      </View>

      {/* Bộ lọc chip */}
      <View style={styles.chipRow}>
        {FILTER_TABS.map((tab) => {
          const active = selectedTab === tab;
          return (
            <TouchableOpacity
              key={tab}
              onPress={() => setSelectedTab(tab)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {tab}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.countRow}>
        <Text style={styles.countText}>
          {filtered.length} món được xếp hạng
        </Text>
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#198762" />
          <Text style={styles.stateText}>Đang tính bảng xếp hạng...</Text>
        </View>
      ) : errorMsg ? (
        <View style={styles.centerState}>
          <Text style={styles.errorText}>{errorMsg}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => void loadRankings(false)}
          >
            <Text style={styles.retryText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item, index) =>
            getPostId(item) || `${item.name}-${index}`
          }
          contentContainerStyle={{ paddingBottom: 110 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadRankings(true)}
              tintColor="#198762"
            />
          }
          ListEmptyComponent={
            <View style={styles.centerState}>
              <Text style={styles.stateText}>
                Chưa có món ăn phù hợp với bộ lọc hiện tại.
              </Text>
            </View>
          }
          renderItem={({ item, index }) => {
            const avg = Number(item.avgRating ?? item.rating ?? 0);
            const bayes = Number(item.bayesScore ?? 0);
            const reviews = Number(item.reviewCount ?? 0);

            return (
              <TouchableOpacity
                style={styles.card}
                activeOpacity={0.85}
                onPress={() => handlePressItem(item)}
              >
                <View style={styles.rankBadge}>
                  <Text style={styles.rankText}>#{index + 1}</Text>
                </View>

                {!!item.imageUrl && (
                  <Image
                    source={{ uri: item.imageUrl }}
                    style={styles.cardImg}
                  />
                )}

                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.cardCat}>
                    {item.category || "Món ăn"} • {reviews} đánh giá
                  </Text>
                  <View style={styles.metricRow}>
                    <Ionicons name="star" size={14} color="#F59E0B" />
                    <Text style={styles.avgText}>{avg.toFixed(1)}</Text>
                    <Text style={styles.bayesText}>{bayes.toFixed(2)}</Text>
                  </View>
                </View>

                <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
              </TouchableOpacity>
            );
          }}
        />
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
    marginTop: 10,
    marginBottom: 14,
  },
  title: { fontSize: 26, fontWeight: "800", color: "#1A1A1A" },
  subtitle: { fontSize: 13, color: "#777", marginTop: 2 },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1E1E1E",
    borderRadius: 24,
    paddingHorizontal: 16,
    height: 46,
    gap: 10,
  },
  searchInput: { flex: 1, color: "#FFFFFF", fontSize: 14 },
  chipRow: { flexDirection: "row", gap: 8, marginVertical: 14 },
  chip: {
    backgroundColor: "#E8F5F0",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
  },
  chipActive: { backgroundColor: "#198762" },
  chipText: { fontSize: 13, fontWeight: "600", color: "#444" },
  chipTextActive: { color: "#FFFFFF" },
  countRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  countText: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#EEEEEE",
    borderRadius: 16,
    padding: 10,
    marginBottom: 12,
    backgroundColor: "#FFFFFF",
  },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#E8F5F0",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },
  rankText: { fontSize: 12, fontWeight: "800", color: "#198762" },
  cardImg: { width: 72, height: 66, borderRadius: 12, backgroundColor: "#EEE" },
  cardInfo: { flex: 1, marginLeft: 12 },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#1A1A1A" },
  cardCat: { fontSize: 12, color: "#777", marginVertical: 3 },
  metricRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  avgText: { fontSize: 12, fontWeight: "700", color: "#1A1A1A" },
  bayesText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#198762",
    marginLeft: 6,
  },
  centerState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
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
