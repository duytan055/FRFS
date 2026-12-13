import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  StatusBar,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons, Feather } from "@expo/vector-icons";
import FreeFoodMap, { MapPlace } from "../../src/components/map/FreeFoodMap";
import PlaceDetailSheet, {
  PlaceDetail,
} from "../../src/components/map/PlaceDetailSheet";
import {
  API_BASE_URL,
  fetchFoodPostById,
  FoodPostItem,
} from "../../src/services/foodApi";

function mapPostToPlace(post: FoodPostItem): MapPlace | null {
  const lat = Number(post.latitude);
  const lng = Number(post.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  return {
    id: post.id,
    userId: post.userId,
    name: post.name,
    category: post.category || "Món ăn",
    likes: "0",
    rating: post.rating ?? 0,
    price: post.price ?? null,
    reviewCount: 0,
    address: post.address,
    image: post.imageUrl,
    lat,
    lng,
    reviews: [],
  } as MapPlace;
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { openPostId, navTs } = useLocalSearchParams<{
    openPostId?: string;
    navTs?: string;
  }>();

  const [selectedPlace, setSelectedPlace] = useState<PlaceDetail | null>(null);
  const [places, setPlaces] = useState<MapPlace[]>([]);
  const [focusLocation, setFocusLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  const placesRef = useRef<MapPlace[]>([]);
  placesRef.current = places;

  const knownPostIdsRef = useRef<Set<string>>(new Set());
  const isFirstLoadRef = useRef(true);
  const handledNavKeyRef = useRef<string | null>(null);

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
    });
    setSelectedPlace(matched);
  }, []);

  const loadPosts = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/posts`);
      const json = await res.json();
      if (!res.ok || !json?.success || !Array.isArray(json.data)) {
        return;
      }

      const rawPosts = json.data as FoodPostItem[];
      const mapped = rawPosts
        .map(mapPostToPlace)
        .filter((item): item is MapPlace => item !== null);

      setPlaces(mapped);

      if (isFirstLoadRef.current) {
        isFirstLoadRef.current = false;
        knownPostIdsRef.current = new Set(mapped.map((p) => p.id));
        return;
      }

      const newlyAdded = mapped.find((p) => !knownPostIdsRef.current.has(p.id));
      knownPostIdsRef.current = new Set(mapped.map((p) => p.id));

      if (newlyAdded) {
        setFocusLocation({
          latitude: newlyAdded.lat,
          longitude: newlyAdded.lng,
        });
      }
    } catch (error) {
      console.log("[HomeScreen] Không tải được danh sách bài đăng:", error);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadPosts();
    }, [loadPosts]),
  );

  useEffect(() => {
    const cleanPostId = typeof openPostId === "string" ? openPostId.trim() : "";
    if (!cleanPostId) return;

    const navKey = `${cleanPostId}:${navTs || ""}`;
    if (handledNavKeyRef.current === navKey) return;
    handledNavKeyRef.current = navKey;

    void (async () => {
      await openPostById(cleanPostId);
      router.setParams({ openPostId: undefined, navTs: undefined });
    })();
  }, [openPostId, navTs, openPostById, router]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <FreeFoodMap
        places={places}
        focusLocation={focusLocation}
        onSelectPlace={(place) => {
          setSelectedPlace(place);
        }}
      />

      <View style={[styles.topOverlay, { top: insets.top + 12 }]}>
        <TouchableOpacity
          style={styles.filterButton}
          activeOpacity={0.8}
          onPress={() => console.log("Mở bộ lọc món ăn")}
        >
          <Feather name="filter" size={20} color="#FFFFFF" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.searchBar}
          activeOpacity={0.9}
          onPress={() => router.push("/search")}
        >
          <Text style={styles.searchPlaceholder}>Tìm kiếm món ăn....</Text>
          <Ionicons name="search" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <PlaceDetailSheet
        place={selectedPlace}
        onClose={() => setSelectedPlace(null)}
        onReviewChanged={() => void loadPosts()}
      />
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
});
