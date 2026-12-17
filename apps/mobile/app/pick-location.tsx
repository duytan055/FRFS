import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Map,
  Camera,
  Marker,
  type CameraRef,
} from "@maplibre/maplibre-react-native";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";
import { getAddressFromCoords } from "../src/services/mapServices";
import { setPickedLocationDraft } from "../src/services/locationDraft";

const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

export default function PickLocationScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    address?: string;
    lat?: string;
    lng?: string;
  }>();

  const startLat = Number(params.lat);
  const startLng = Number(params.lng);
  const initialLat = Number.isFinite(startLat) ? startLat : 13.7765;
  const initialLng = Number.isFinite(startLng) ? startLng : 109.2236;

  const cameraRef = useRef<CameraRef | null>(null);
  const [queryAddress, setQueryAddress] = useState(
    typeof params.address === "string" ? params.address : "",
  );
  const [markerCoord, setMarkerCoord] = useState<{
    latitude: number;
    longitude: number;
  }>({
    latitude: initialLat,
    longitude: initialLng,
  });
  const [searching, setSearching] = useState(false);

  const zoomToCoord = (lat: number, lng: number) => {
    cameraRef.current?.flyTo?.({
      center: [lng, lat],
      zoom: 16,
      duration: 600,
    });
  };

  // Nếu mở màn hình mà đã có địa chỉ sẵn thì tự thử tìm vị trí đó luôn
  useEffect(() => {
    const trimmed = (
      typeof params.address === "string" ? params.address : ""
    ).trim();
    if (!trimmed) return;

    (async () => {
      try {
        setSearching(true);
        const results = await Location.geocodeAsync(trimmed);
        if (results && results.length > 0) {
          const next = {
            latitude: results[0].latitude,
            longitude: results[0].longitude,
          };
          setMarkerCoord(next);
          setTimeout(() => zoomToCoord(next.latitude, next.longitude), 200);
        }
      } catch {
        // Giữ tọa độ ban đầu nếu chưa tìm thấy
      } finally {
        setSearching(false);
      }
    })();
  }, [params.address]);

  const handleSearchAddress = async () => {
    const trimmed = queryAddress.trim();
    if (!trimmed) {
      Alert.alert(
        "Nhập địa chỉ",
        "Vui lòng nhập địa chỉ cụ thể để tìm trên bản đồ.",
      );
      return;
    }

    try {
      setSearching(true);
      const results = await Location.geocodeAsync(trimmed);
      if (!results || results.length === 0) {
        Alert.alert(
          "Không tìm thấy vị trí",
          "Không tìm thấy tọa độ khớp với địa chỉ này. Bạn hãy thử ghi rõ tên đường/phường/thành phố hoặc chạm trực tiếp lên bản đồ để ghim.",
        );
        return;
      }

      const next = {
        latitude: results[0].latitude,
        longitude: results[0].longitude,
      };
      setMarkerCoord(next);
      zoomToCoord(next.latitude, next.longitude);
    } catch {
      Alert.alert("Lỗi tìm kiếm", "Không thể tìm vị trí lúc này, thử lại nhé.");
    } finally {
      setSearching(false);
    }
  };

  const handleMapPress = async (event: {
    nativeEvent: { lngLat: [number, number] };
  }) => {
    const [longitude, latitude] = event.nativeEvent.lngLat;
    setMarkerCoord({ latitude, longitude });

    try {
      const reverseAddr = await getAddressFromCoords(latitude, longitude);
      if (reverseAddr) {
        setQueryAddress(reverseAddr);
      }
    } catch {
      // Không cần chặn nếu reverse geocode không trả về tên đường
    }
  };

  const handleConfirm = () => {
    const finalAddr =
      queryAddress.trim() ||
      `${markerCoord.latitude.toFixed(5)}, ${markerCoord.longitude.toFixed(5)}`;

    setPickedLocationDraft({
      address: finalAddr,
      latitude: markerCoord.latitude,
      longitude: markerCoord.longitude,
    });

    router.back();
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={26} color="#1A1A1A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Ghim vị trí quán</Text>
        <TouchableOpacity onPress={handleConfirm} style={styles.doneBtn}>
          <Text style={styles.doneText}>Xong</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchBox}>
        <TextInput
          style={styles.searchInput}
          placeholder="Nhập địa chỉ cụ thể (VD: 113 Nguyễn Huệ, Quy Nhơn)"
          placeholderTextColor="#888"
          value={queryAddress}
          onChangeText={setQueryAddress}
          onSubmitEditing={handleSearchAddress}
          returnKeyType="search"
        />
        <TouchableOpacity
          style={styles.searchBtn}
          onPress={handleSearchAddress}
          disabled={searching}
        >
          {searching ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name="search" size={20} color="#FFFFFF" />
          )}
        </TouchableOpacity>
      </View>

      <Map
        style={styles.map}
        mapStyle={MAP_STYLE_URL}
        onPress={handleMapPress}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{
            center: [markerCoord.longitude, markerCoord.latitude],
            zoom: 15,
          }}
        />
        <Marker
          id="picked-location"
          lngLat={[markerCoord.longitude, markerCoord.latitude]}
          anchor="bottom"
        >
          <View pointerEvents="none">
            <Ionicons name="location" size={42} color="#E53935" />
          </View>
        </Marker>
      </Map>

      <View style={styles.footer}>
        <Text style={styles.coordText}>
          Ghim: {markerCoord.latitude.toFixed(5)},{" "}
          {markerCoord.longitude.toFixed(5)}
        </Text>
        <Text style={styles.subText}>
          Chạm vào bản đồ để đặt ghim đúng vị trí quán rồi bấm Xong.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#EFEFEF",
  },
  headerTitle: { fontSize: 17, fontWeight: "800", color: "#1A1A1A" },
  doneBtn: {
    backgroundColor: "#198762",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
  },
  doneText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
    zIndex: 5,
  },
  searchInput: {
    flex: 1,
    height: 44,
    backgroundColor: "#F2F2F2",
    borderRadius: 20,
    paddingHorizontal: 14,
    fontSize: 14,
    color: "#1A1A1A",
  },
  searchBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#198762",
    justifyContent: "center",
    alignItems: "center",
  },
  map: { flex: 1 },
  footer: {
    padding: 14,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#EFEFEF",
  },
  coordText: { fontSize: 13, fontWeight: "700", color: "#1A1A1A" },
  subText: { fontSize: 12, color: "#666666", marginTop: 2 },
});
