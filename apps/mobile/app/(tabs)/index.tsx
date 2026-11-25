import React, { useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  StatusBar,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons, Feather } from "@expo/vector-icons";
import FreeFoodMap from "../../src/components/map/FreeFoodMap";
import PlaceDetailSheet, {
  PlaceDetail,
} from "../../src/components/map/PlaceDetailSheet";

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [selectedPlace, setSelectedPlace] = useState<PlaceDetail | null>(null);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* 1. Bản đồ tràn toàn bộ màn hình */}
      <FreeFoodMap
        onSelectPlace={(place) => {
          setSelectedPlace(place);
        }}
      />

      {/* 2. Thanh công cụ nổi phía trên: Nút lọc bên trái + Nút tìm kiếm bên phải */}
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

      {/* 3. Bottom Sheet 2 nấc (HC-03 -> Chi tiết món ăn) */}
      <PlaceDetailSheet
        place={selectedPlace}
        onClose={() => setSelectedPlace(null)}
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
