import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Image,
  TouchableOpacity,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  Map,
  Camera,
  Marker,
  UserLocation,
  type CameraRef,
} from "@maplibre/maplibre-react-native";
import * as Location from "expo-location";
import { PlaceDetail } from "./PlaceDetailSheet";

export interface MapPlace extends PlaceDetail {
  lat: number;
  lng: number;
  userId?: string;
}

export interface MapFocusLocation {
  latitude: number;
  longitude: number;
  ts?: number;
}

interface FreeFoodMapProps {
  places?: MapPlace[];
  focusLocation?: MapFocusLocation | null;
  highlightedPlaceId?: string | null;
  onSelectPlace?: (place: MapPlace) => void;
  onUserLocationChange?: (location: [number, number]) => void;
}

const OPENFREEMAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const DEFAULT_CENTER: [number, number] = [109.2196, 13.7829]; // [lng, lat]
const USER_ZOOM = 15; // càng lớn càng sát (13: cả thành phố, 15: vài khu phố, 17: từng con đường)

function FoodPhotoMarker({
  place,
  isHighlighted,
  onPress,
}: {
  place: MapPlace;
  isHighlighted: boolean;
  onPress: () => void;
}) {
  const hasRating = Number.isFinite(place.rating) && place.rating > 0;

  return (
    <Marker
      id={`place-marker-${place.id}`}
      lngLat={[place.lng, place.lat]}
      anchor="left"
      offset={[-26, 0]}
      onPress={onPress}
    >
      <View
        style={[
          styles.markerCard,
          isHighlighted && styles.markerCardHighlighted,
        ]}
      >
        <View
          style={[
            styles.markerImageFrame,
            isHighlighted && styles.markerImageFrameHighlighted,
          ]}
        >
          {place.image ? (
            <Image
              source={{ uri: place.image }}
              style={styles.markerImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.markerImageFallback}>
              <Ionicons name="restaurant-outline" size={18} color="#198762" />
            </View>
          )}
        </View>
        <View style={styles.markerInfo}>
          <Text style={styles.markerName} numberOfLines={1}>
            {place.name}
          </Text>
          <View style={styles.markerRating}>
            <Text style={styles.markerRatingText}>
              {hasRating ? place.rating.toFixed(1) : "Mới"}
            </Text>
            {hasRating && (
              <Ionicons name="star" size={11} color="#F6AE00" />
            )}
          </View>
        </View>
      </View>
    </Marker>
  );
}

export default function FreeFoodMap({
  places,
  focusLocation,
  highlightedPlaceId,
  onSelectPlace,
  onUserLocationChange,
}: FreeFoodMapProps) {
  const cameraRef = useRef<CameraRef | null>(null);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [hasLocationPermission, setHasLocationPermission] = useState(false);
  const [mapLoadError, setMapLoadError] = useState(false);
  const [mapRetryKey, setMapRetryKey] = useState(0);

  const markersToRender = (places ?? []).filter(
    (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng),
  );

  const focusLocationRef = useRef(focusLocation);
  focusLocationRef.current = focusLocation;

  // Vị trí mới nhất đã biết của người dùng (cập nhật liên tục bằng watchPosition)
  const latestCoordsRef = useRef<[number, number] | null>(null);
  const hasAutoCenteredRef = useRef(false);

  const flyToUser = (coords: [number, number]) => {
    cameraRef.current?.flyTo?.({
      center: coords,
      zoom: USER_ZOOM,
      duration: 800,
    });
  };

  // Nút định vị: bay ngay tới vị trí mới nhất, không chờ GPS
  const handleLocatePress = () => {
    const coords = latestCoordsRef.current ?? userLocation;
    if (coords) flyToUser(coords);
  };

  // Theo dõi vị trí liên tục khi đã có quyền
  useEffect(() => {
    if (!hasLocationPermission) return;
    let subscription: Location.LocationSubscription | null = null;
    let cancelled = false;

    Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Balanced,
        distanceInterval: 10,
        timeInterval: 5000,
      },
      (loc) => {
        const coords: [number, number] = [
          loc.coords.longitude,
          loc.coords.latitude,
        ];
        latestCoordsRef.current = coords;
        onUserLocationChange?.(coords);
        // Lần đầu có vị trí chính xác: bay tới đó (trừ khi đang xem một địa điểm cụ thể)
        if (!hasAutoCenteredRef.current) {
          hasAutoCenteredRef.current = true;
          if (!focusLocationRef.current) flyToUser(coords);
        }
      },
    )
      .then((sub) => {
        if (cancelled) sub.remove();
        else subscription = sub;
      })
      .catch((error) =>
        console.log("Không theo dõi được vị trí hiện tại:", error),
      );

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [hasLocationPermission, onUserLocationChange]);

  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          setUserLocation(DEFAULT_CENTER);
          setLoading(false);
          return;
        }
        setHasLocationPermission(true);

        const lastKnown = await Location.getLastKnownPositionAsync({});
        if (lastKnown) {
          // Hiện bản đồ ngay bằng vị trí gần nhất; watchPosition sẽ cập nhật sau
          const coords: [number, number] = [
            lastKnown.coords.longitude,
            lastKnown.coords.latitude,
          ];
          latestCoordsRef.current = coords;
          setUserLocation(coords);
          onUserLocationChange?.(coords);
          setLoading(false);
          return;
        }

        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        latestCoordsRef.current = [loc.coords.longitude, loc.coords.latitude];
        onUserLocationChange?.(latestCoordsRef.current);
        setUserLocation(latestCoordsRef.current);
      } catch (error) {
        console.log("Không lấy được GPS, dùng vị trí mặc định:", error);
        setUserLocation(DEFAULT_CENTER);
      } finally {
        setLoading(false);
      }
    })();
  }, [onUserLocationChange]);

  useEffect(() => {
    if (
      !loading &&
      focusLocation &&
      Number.isFinite(focusLocation.latitude) &&
      Number.isFinite(focusLocation.longitude) &&
      cameraRef.current
    ) {
      const targetCenter: [number, number] = [
        focusLocation.longitude,
        focusLocation.latitude,
      ];
      const timer = setTimeout(() => {
        cameraRef.current?.flyTo?.({
          center: targetCenter,
          zoom: 15,
          duration: 700,
        });
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [focusLocation, loading]);

  if (loading || !userLocation) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#198762" />
      </View>
    );
  }

  const hasFocus =
    !!focusLocation &&
    Number.isFinite(focusLocation.latitude) &&
    Number.isFinite(focusLocation.longitude);

  const initialCenter: [number, number] = hasFocus
    ? [focusLocation!.longitude, focusLocation!.latitude]
    : userLocation;

  return (
    <View style={styles.container}>
      <Map
        key={mapRetryKey}
        style={styles.map}
        mapStyle={OPENFREEMAP_STYLE_URL}
        onDidFinishLoadingMap={() => setMapLoadError(false)}
        onDidFailLoadingMap={() => setMapLoadError(true)}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{
            center: initialCenter,
            zoom: hasFocus || hasLocationPermission ? USER_ZOOM : 13.5,
          }}
        />
        {hasLocationPermission && <UserLocation accuracy heading animated />}
        {markersToRender.map((place) => (
          <FoodPhotoMarker
            key={place.id}
            place={place}
            isHighlighted={highlightedPlaceId === place.id}
            onPress={() => onSelectPlace && onSelectPlace(place)}
          />
        ))}
      </Map>

      {mapLoadError && (
        <View style={styles.mapErrorCard}>
          <Ionicons name="cloud-offline-outline" size={22} color="#374151" />
          <Text style={styles.mapErrorText}>
            Không thể tải bản đồ. Kiểm tra kết nối mạng và thử lại.
          </Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => {
              setMapLoadError(false);
              setMapRetryKey((key) => key + 1);
            }}
            activeOpacity={0.8}
          >
            <Ionicons name="refresh" size={16} color="#FFFFFF" />
            <Text style={styles.retryText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      )}

      {hasLocationPermission && (
        <TouchableOpacity
          style={styles.locateButton}
          onPress={handleLocatePress}
          activeOpacity={0.8}
        >
          <Ionicons name="locate" size={22} color="#198762" />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { width: "100%", height: "100%" },
  loader: { flex: 1, justifyContent: "center", alignItems: "center" },
  locateButton: {
    position: "absolute",
    right: 16,
    bottom: 120,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    elevation: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  mapErrorCard: {
    position: "absolute",
    top: "42%",
    left: 28,
    right: 28,
    alignItems: "center",
    gap: 10,
    padding: 18,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
  },
  mapErrorText: {
    color: "#374151",
    fontSize: 14,
    textAlign: "center",
  },
  retryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 18,
    backgroundColor: "#198762",
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  retryText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  markerCard: {
    width: 134,
    height: 52,
    padding: 3,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3.5,
  },
  markerCardHighlighted: {
    backgroundColor: "#FFFBEB",
    borderWidth: 2,
    borderColor: "#F59E0B",
    elevation: 7,
    shadowColor: "#F59E0B",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
  },
  markerImageFrame: {
    width: 44,
    height: 44,
    padding: 2,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: "#198762",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  markerImageFrameHighlighted: {
    borderColor: "#F59E0B",
  },
  markerImage: {
    width: "100%",
    height: "100%",
    borderRadius: 18,
  },
  markerImageFallback: {
    width: "100%",
    height: "100%",
    borderRadius: 18,
    backgroundColor: "#E6F4EE",
    alignItems: "center",
    justifyContent: "center",
  },
  markerInfo: {
    flex: 1,
    minWidth: 0,
    marginLeft: 6,
    justifyContent: "center",
    gap: 2,
  },
  markerName: {
    color: "#17211D",
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 14,
  },
  markerRating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  markerRatingText: {
    color: "#9A6700",
    fontSize: 10,
    fontWeight: "700",
  },
});
