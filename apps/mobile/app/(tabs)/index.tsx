import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  DeviceEventEmitter,
  Modal,
  Pressable,
  ScrollView,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons, Feather } from "@expo/vector-icons";
import FreeFoodMap, {
  MapFocusLocation,
  MapPlace,
} from "../../src/components/map/FreeFoodMap";
import PlaceDetailSheet, {
  PlaceDetail,
} from "../../src/components/map/PlaceDetailSheet";
import {
  API_BASE_URL,
  fetchFoodPostById,
  FoodPostItem,
} from "../../src/services/foodApi";

export const HOME_TAB_RELOAD_EVENT = "HOME_TAB_RELOAD_EVENT";

const FILTER_CATEGORIES = [
  "Tất cả",
  "Hải sản",
  "Món nước",
  "Ăn vặt",
  "Đặc sản",
  "Đồ uống",
] as const;

const MIN_RATING_OPTIONS = [
  { label: "Tất cả", value: 0 },
  { label: "3.0★+", value: 3 },
  { label: "4.0★+", value: 4 },
  { label: "4.5★+", value: 4.5 },
] as const;

const MAX_DISTANCE_OPTIONS = [
  { label: "Bất kỳ", value: null },
  { label: "≤ 1 km", value: 1 },
  { label: "≤ 5 km", value: 5 },
  { label: "≤ 10 km", value: 10 },
] as const;

const MAX_PRICE_OPTIONS = [
  { label: "Bất kỳ", value: null },
  { label: "≤ 50.000đ", value: 50000 },
  { label: "≤ 100.000đ", value: 100000 },
  { label: "≤ 200.000đ", value: 200000 },
] as const;

function normalizeVietnamese(input?: string | null): string {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function distanceInKm(
  first: [number, number],
  second: [number, number],
): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const [firstLng, firstLat] = first;
  const [secondLng, secondLat] = second;
  const latDelta = toRadians(secondLat - firstLat);
  const lngDelta = toRadians(secondLng - firstLng);
  const a =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(toRadians(firstLat)) *
      Math.cos(toRadians(secondLat)) *
      Math.sin(lngDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function matchesSearch(place: MapPlace, rawQuery: string): boolean {
  const query = normalizeVietnamese(rawQuery);
  if (!query) return true;
  const tokens = query.split(" ").filter(Boolean);
  const text = normalizeVietnamese(
    `${place.name} ${place.category || ""} ${place.address || ""}`,
  );
  return text.includes(query) || tokens.every((token) => text.includes(token));
}

function mapPostToPlace(post: FoodPostItem): MapPlace | null {
  const lat = Number(post.latitude);
  const lng = Number(post.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  const reviewCount = post.reviewCount ?? 0;

  return {
    id: post.id,
    userId: post.userId,
    name: post.name,
    category: post.category || "Món ăn",
    caption: post.caption ?? null,
    likes: "0",
    rating:
      reviewCount > 0
        ? (post.avgRating ?? post.rating ?? 0)
        : (post.rating ?? 0),
    price: post.price ?? null,
    reviewCount,
    address: post.address,
    image: post.imageUrl,
    imageUrls: post.imageUrls?.filter(Boolean),
    lat,
    lng,
    reviews: [],
  } as MapPlace;
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { openPostId, searchQuery, navTs } = useLocalSearchParams<{
    openPostId?: string;
    searchQuery?: string;
    navTs?: string;
  }>();

  const [selectedPlace, setSelectedPlace] = useState<PlaceDetail | null>(null);
  const [places, setPlaces] = useState<MapPlace[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState<boolean>(true);
  const [focusLocation, setFocusLocation] = useState<MapFocusLocation | null>(
    null,
  );
  const [userLocation, setUserLocation] = useState<[number, number] | null>(
    null,
  );
  const [highlightedPlaceId, setHighlightedPlaceId] = useState<string | null>(
    null,
  );
  const [activeSearchLabel, setActiveSearchLabel] = useState<string>("");
  const [activeMapSearchQuery, setActiveMapSearchQuery] = useState<string>("");

  // State bộ lọc đang áp dụng
  const [selectedCategory, setSelectedCategory] = useState<string>("Tất cả");
  const [minRating, setMinRating] = useState<number>(0);
  const [maxDistanceKm, setMaxDistanceKm] = useState<number | null>(null);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);

  // State tạm trong modal lọc
  const [filterModalVisible, setFilterModalVisible] = useState<boolean>(false);
  const [draftCategory, setDraftCategory] = useState<string>("Tất cả");
  const [draftMinRating, setDraftMinRating] = useState<number>(0);
  const [draftMaxDistanceKm, setDraftMaxDistanceKm] = useState<number | null>(
    null,
  );
  const [draftMaxPrice, setDraftMaxPrice] = useState<number | null>(null);

  const placesRef = useRef<MapPlace[]>([]);
  placesRef.current = places;
  const handleUserLocationChange = useCallback(
    (location: [number, number]) => setUserLocation(location),
    [],
  );

  const knownPostIdsRef = useRef<Set<string>>(new Set());
  const isFirstLoadRef = useRef(true);
  const handledNavKeyRef = useRef<string | null>(null);

  const hasActiveFilter =
    selectedCategory !== "Tất cả" ||
    minRating > 0 ||
    maxDistanceKm !== null ||
    maxPrice !== null;

  const filteredPlaces = useMemo(() => {
    return places.filter((item) => {
      const catNorm = normalizeVietnamese(item.category);
      const selectedCatNorm = normalizeVietnamese(selectedCategory);
      const matchCat =
        selectedCategory === "Tất cả" ||
        catNorm === selectedCatNorm ||
        catNorm.includes(selectedCatNorm);

      const ratingVal = Number(item.rating ?? 0);
      const matchRating = ratingVal >= minRating;
      const priceVal = Number(item.price);
      const matchPrice =
        maxPrice === null ||
        (item.price !== null &&
          item.price !== undefined &&
          Number.isFinite(priceVal) &&
          priceVal <= maxPrice);
      const matchDistance =
        maxDistanceKm === null ||
        (userLocation !== null &&
          distanceInKm(userLocation, [item.lng, item.lat]) <= maxDistanceKm);

      return (
        matchCat &&
        matchRating &&
        matchPrice &&
        matchDistance &&
        matchesSearch(item, activeMapSearchQuery)
      );
    });
  }, [
    places,
    selectedCategory,
    minRating,
    maxDistanceKm,
    maxPrice,
    userLocation,
    activeMapSearchQuery,
  ]);

  const openFilterModal = () => {
    setDraftCategory(selectedCategory);
    setDraftMinRating(minRating);
    setDraftMaxDistanceKm(maxDistanceKm);
    setDraftMaxPrice(maxPrice);
    setFilterModalVisible(true);
  };

  const applyFilter = () => {
    setSelectedCategory(draftCategory);
    setMinRating(draftMinRating);
    setMaxDistanceKm(draftMaxDistanceKm);
    setMaxPrice(draftMaxPrice);
    setSelectedPlace(null);
    setFilterModalVisible(false);
  };

  const resetFilter = () => {
    setDraftCategory("Tất cả");
    setDraftMinRating(0);
    setDraftMaxDistanceKm(null);
    setDraftMaxPrice(null);
    setSelectedCategory("Tất cả");
    setMinRating(0);
    setMaxDistanceKm(null);
    setMaxPrice(null);
    setSelectedPlace(null);
    setFilterModalVisible(false);
  };

  const triggerHighlightForPlace = useCallback(
    (place: MapPlace, label: string) => {
      setHighlightedPlaceId(place.id);
      setActiveSearchLabel(label);
      setFocusLocation({
        latitude: place.lat,
        longitude: place.lng,
        ts: Date.now(),
      });
    },
    [],
  );

  const openPostById = useCallback(async (targetPostId: string) => {
    const cleanId = String(targetPostId || "").trim();
    if (!cleanId) return;

    let matched = placesRef.current.find((p) => p.id === cleanId) || null;

    if (!matched) {
      try {
        const fetched = await fetchFoodPostById(cleanId);
        if (fetched) {
          matched = mapPostToPlace(fetched);
          if (matched) {
            const targetPlace = matched;
            setPlaces((prev) =>
              prev.some((item) => item.id === targetPlace.id)
                ? prev
                : [targetPlace, ...prev],
            );
          }
        }
      } catch (error) {
        console.log("[HomeScreen] Không tải được bài đăng theo ID:", error);
      }
    }

    if (!matched) return;

    setFocusLocation({
      latitude: matched.lat,
      longitude: matched.lng,
      ts: Date.now(),
    });
    setSelectedPlace(matched);
  }, []);

  const highlightBySearchQuery = useCallback(
    (rawQuery: string, sourcePlaces?: MapPlace[]) => {
      const trimmed = rawQuery.trim();
      const qNorm = normalizeVietnamese(trimmed);
      if (!qNorm) return;

      const tokens = qNorm.split(" ").filter(Boolean);
      const candidates = sourcePlaces ?? placesRef.current;

      const matchedInName = candidates.find((p) => {
        const nameNorm = normalizeVietnamese(p.name);
        return nameNorm.includes(qNorm) ||
          tokens.every((token) => nameNorm.includes(token));
      });

      const matched =
        matchedInName ||
        candidates.find((p) => matchesSearch(p, trimmed)) ||
        null;

      if (matched) {
        triggerHighlightForPlace(matched, `${matched.name} (${trimmed})`);
      } else {
        setHighlightedPlaceId(null);
        setActiveSearchLabel(`Tìm kiếm: "${trimmed}"`);
        setSelectedPlace(null);
        setFocusLocation(null);
        Alert.alert("Thông báo", "Không tìm thấy món ăn bạn tìm!");
      }
    },
    [triggerHighlightForPlace],
  );

  const loadPosts = useCallback(async (): Promise<MapPlace[]> => {
    setLoadingPlaces(true);
    try {
      const res = await fetch(`${API_BASE_URL}/posts`);
      const json = await res.json();
      if (!res.ok || !json?.success || !Array.isArray(json.data)) {
        return placesRef.current;
      }

      const rawPosts = json.data as FoodPostItem[];
      const mapped = rawPosts
        .map(mapPostToPlace)
        .filter((item): item is MapPlace => item !== null);

      setPlaces(mapped);

      if (isFirstLoadRef.current) {
        isFirstLoadRef.current = false;
        knownPostIdsRef.current = new Set(mapped.map((p) => p.id));
        return mapped;
      }

      const newlyAdded = mapped.find((p) => !knownPostIdsRef.current.has(p.id));
      knownPostIdsRef.current = new Set(mapped.map((p) => p.id));

      if (newlyAdded) {
        setFocusLocation({
          latitude: newlyAdded.lat,
          longitude: newlyAdded.lng,
          ts: Date.now(),
        });
      }

      return mapped;
    } catch (error) {
      console.log("[HomeScreen] Không tải được danh sách bài đăng:", error);
      return placesRef.current;
    } finally {
      setLoadingPlaces(false);
    }
  }, []);

  const clearHighlightAndReload = useCallback(() => {
    setHighlightedPlaceId(null);
    setActiveSearchLabel("");
    setSelectedPlace(null);
    setSelectedCategory("Tất cả");
    setMinRating(0);
    setMaxDistanceKm(null);
    setMaxPrice(null);
    setActiveMapSearchQuery("");
    setFocusLocation(null);
    void loadPosts();
  }, [loadPosts]);

  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(
      HOME_TAB_RELOAD_EVENT,
      clearHighlightAndReload,
    );
    return () => {
      subscription.remove();
    };
  }, [clearHighlightAndReload]);

  useFocusEffect(
    useCallback(() => {
      void loadPosts();
    }, [loadPosts]),
  );

  useEffect(() => {
    const cleanPostId = typeof openPostId === "string" ? openPostId.trim() : "";
    const cleanQuery =
      typeof searchQuery === "string" ? searchQuery.trim().slice(0, 100) : "";

    if (!cleanPostId && !cleanQuery) return;

    const navKey = `${cleanPostId}:${cleanQuery}:${navTs || ""}`;
    if (handledNavKeyRef.current === navKey) return;
    handledNavKeyRef.current = navKey;

    void (async () => {
      if (cleanPostId) {
        await openPostById(cleanPostId);
      }
      if (cleanQuery) {
        setActiveMapSearchQuery(cleanQuery);
        setSelectedPlace(null);
        setHighlightedPlaceId(null);
        setFocusLocation(null);
        setActiveSearchLabel(`Tìm kiếm: "${cleanQuery}"`);
        const latestPlaces = await loadPosts();
        const eligiblePlaces = latestPlaces.filter((place) => {
          const catNorm = normalizeVietnamese(place.category);
          const selectedCatNorm = normalizeVietnamese(selectedCategory);
          const matchCategory =
            selectedCategory === "Tất cả" ||
            catNorm === selectedCatNorm ||
            catNorm.includes(selectedCatNorm);
          const matchRating = Number(place.rating ?? 0) >= minRating;
          const priceVal = Number(place.price);
          const matchPrice =
            maxPrice === null ||
            (place.price !== null &&
              place.price !== undefined &&
              Number.isFinite(priceVal) &&
              priceVal <= maxPrice);
          const matchDistance =
            maxDistanceKm === null ||
            (userLocation !== null &&
              distanceInKm(userLocation, [place.lng, place.lat]) <=
                maxDistanceKm);
          return (
            matchCategory &&
            matchRating &&
            matchPrice &&
            matchDistance &&
            matchesSearch(place, cleanQuery)
          );
        });
        highlightBySearchQuery(cleanQuery, eligiblePlaces);
      }
      router.setParams({
        openPostId: undefined,
        searchQuery: undefined,
        navTs: undefined,
      });
    })();
  }, [
    openPostId,
    searchQuery,
    navTs,
    openPostById,
    loadPosts,
    highlightBySearchQuery,
    selectedCategory,
    minRating,
    maxPrice,
    maxDistanceKm,
    userLocation,
    router,
  ]);

  const clearMapSearch = useCallback(() => {
    setActiveMapSearchQuery("");
    setActiveSearchLabel("");
    setHighlightedPlaceId(null);
    setSelectedPlace(null);
    setFocusLocation(null);
    router.setParams({ searchQuery: undefined, navTs: undefined });
  }, [router]);

  const resetAppliedFilters = useCallback(() => {
    setSelectedCategory("Tất cả");
    setMinRating(0);
    setMaxDistanceKm(null);
    setMaxPrice(null);
    setSelectedPlace(null);
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <FreeFoodMap
        places={filteredPlaces}
        focusLocation={focusLocation}
        highlightedPlaceId={highlightedPlaceId}
        onUserLocationChange={handleUserLocationChange}
        onSelectPlace={(place) => {
          setSelectedPlace(place);
        }}
      />

      <View style={[styles.topOverlay, { top: insets.top + 12 }]}>
        <TouchableOpacity
          style={[
            styles.filterButton,
            hasActiveFilter && styles.filterButtonActive,
          ]}
          activeOpacity={0.8}
          onPress={openFilterModal}
        >
          <Feather name="filter" size={20} color="#FFFFFF" />
          {hasActiveFilter && <View style={styles.filterDot} />}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.searchBar}
          activeOpacity={0.9}
          onPress={() => router.push("/search")}
        >
          <Text style={styles.searchPlaceholder} numberOfLines={1}>
            {activeSearchLabel ||
              (hasActiveFilter
                ? `Đang lọc: ${selectedCategory}${minRating > 0 ? ` · ${minRating}★+` : ""}${maxDistanceKm !== null ? ` · ≤${maxDistanceKm} km` : ""}${maxPrice !== null ? ` · ≤${maxPrice.toLocaleString("vi-VN")}đ` : ""}`
                : "Tìm kiếm món ăn....")}
          </Text>
          <Ionicons name="search" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {!loadingPlaces &&
        filteredPlaces.length === 0 &&
        (activeMapSearchQuery || hasActiveFilter) && (
          <View style={[styles.noResultsBanner, { top: insets.top + 68 }]}>
            <Text style={styles.noResultsText}>
              {activeMapSearchQuery
                ? "Không tìm thấy quán ăn có món bạn tìm!"
                : "Không tìm thấy quán ăn phù hợp!"}
            </Text>
            <TouchableOpacity
              onPress={
                activeMapSearchQuery ? clearMapSearch : resetAppliedFilters
              }
              activeOpacity={0.8}
            >
              <Text style={styles.noResultsAction}>
                {activeMapSearchQuery ? "Xóa tìm kiếm" : "Đặt lại bộ lọc"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

      <PlaceDetailSheet
        place={selectedPlace}
        onClose={() => setSelectedPlace(null)}
        onReviewChanged={() => void loadPosts()}
      />

      {/* Modal lọc món ăn trên bản đồ */}
      <Modal
        visible={filterModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setFilterModalVisible(false)}
        >
          <Pressable style={styles.modalCard} onPress={() => undefined}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Lọc món ăn trên bản đồ</Text>
              <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
                <Ionicons name="close" size={22} color="#1A1A1A" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.filterOptionsScroll}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.modalLabel}>Danh mục</Text>
              <View style={styles.optionWrap}>
                {FILTER_CATEGORIES.map((cat) => {
                  const active = draftCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[
                        styles.optionChip,
                        active && styles.optionChipActive,
                      ]}
                      onPress={() => setDraftCategory(cat)}
                    >
                      <Text
                        style={[
                          styles.optionChipText,
                          active && styles.optionChipTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.modalLabel}>Điểm đánh giá tối thiểu</Text>
              <View style={styles.optionWrap}>
                {MIN_RATING_OPTIONS.map((opt) => {
                  const active = draftMinRating === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.label}
                      style={[
                        styles.optionChip,
                        active && styles.optionChipActive,
                      ]}
                      onPress={() => setDraftMinRating(opt.value)}
                    >
                      <Text
                        style={[
                          styles.optionChipText,
                          active && styles.optionChipTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.modalLabel}>Khoảng cách tối đa</Text>
              {userLocation ? (
                <View style={styles.optionWrap}>
                  {MAX_DISTANCE_OPTIONS.map((opt) => {
                    const active = draftMaxDistanceKm === opt.value;
                    return (
                      <TouchableOpacity
                        key={opt.label}
                        style={[
                          styles.optionChip,
                          active && styles.optionChipActive,
                        ]}
                        onPress={() => setDraftMaxDistanceKm(opt.value)}
                      >
                        <Text
                          style={[
                            styles.optionChipText,
                            active && styles.optionChipTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <Text style={styles.locationHint}>
                  Cho phép truy cập vị trí để lọc theo khoảng cách.
                </Text>
              )}

              <Text style={styles.modalLabel}>Giá tối đa</Text>
              <View style={styles.optionWrap}>
                {MAX_PRICE_OPTIONS.map((opt) => {
                  const active = draftMaxPrice === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.label}
                      style={[
                        styles.optionChip,
                        active && styles.optionChipActive,
                      ]}
                      onPress={() => setDraftMaxPrice(opt.value)}
                    >
                      <Text
                        style={[
                          styles.optionChipText,
                          active && styles.optionChipTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.resetBtn} onPress={resetFilter}>
                <Text style={styles.resetBtnText}>Đặt lại</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.applyBtn} onPress={applyFilter}>
                <Text style={styles.applyBtnText}>Áp dụng</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  topOverlay: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    zIndex: 10,
  },
  noResultsBanner: {
    position: "absolute",
    left: 18,
    right: 18,
    zIndex: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
  },
  noResultsText: { flex: 1, color: "#374151", fontSize: 13 },
  noResultsAction: { color: "#198762", fontSize: 12, fontWeight: "700" },
  filterButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#1E1E1E",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
  filterButtonActive: {
    backgroundColor: "#198762",
  },
  filterDot: {
    position: "absolute",
    top: 8,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#FFD233",
  },
  searchBar: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#1E1E1E",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
  searchPlaceholder: {
    flex: 1,
    color: "#B0B0B0",
    fontSize: 15,
    marginRight: 8,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    maxHeight: "88%",
  },
  filterOptionsScroll: { flexShrink: 1 },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#1A1A1A",
  },
  modalLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#374151",
    marginTop: 8,
    marginBottom: 8,
  },
  optionWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  optionChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: "#F3F4F6",
  },
  optionChipActive: {
    backgroundColor: "#E2F3EC",
    borderWidth: 1,
    borderColor: "#198762",
  },
  optionChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
  },
  optionChipTextActive: {
    color: "#198762",
    fontWeight: "700",
  },
  locationHint: {
    color: "#6B7280",
    fontSize: 12,
    paddingVertical: 6,
  },
  modalFooter: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 18,
  },
  resetBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: "#F3F4F6",
  },
  resetBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#4B5563",
  },
  applyBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: "#198762",
  },
  applyBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
