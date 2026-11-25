import React, { useEffect, useState } from "react";
import { View, StyleSheet, ActivityIndicator } from "react-native";
import MapView, { Marker } from "react-native-maps";
import * as Location from "expo-location";
import { PlaceDetail } from "./PlaceDetailSheet";

export interface MapPlace extends PlaceDetail {
  lat: number;
  lng: number;
}

const SAMPLE_RESTAURANTS: MapPlace[] = [
  {
    id: "1",
    name: "Bánh xèo tôm nhảy",
    category: "Món khô",
    likes: "1.2k",
    rating: 4.8,
    reviewCount: 2,
    address: "14 Diên Hồng, Quy Nhơn",
    image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=600",
    lat: 13.7765,
    lng: 109.2236,
    reviews: [
      {
        id: "r1",
        user: "Thực khách 01",
        rating: "5,0",
        comment:
          "Vỏ bánh giòn rụm, tôm đất tươi ngọt, nước chấm pha vừa miệng.",
      },
      {
        id: "r2",
        user: "Thực khách 02",
        rating: "4,5",
        comment: "Rau sống sạch, phục vụ nhanh dù quán rất đông vào buổi tối.",
      },
    ],
  },
  {
    id: "2",
    name: "Bún chả cá",
    category: "Món nước",
    likes: "750",
    rating: 4.7,
    reviewCount: 2,
    address: "261 Tăng Bạt Hổ, Quy Nhơn",
    image: "https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?w=600",
    lat: 13.7812,
    lng: 109.2189,
    reviews: [
      {
        id: "r3",
        user: "Thực khách 01",
        rating: "5,0",
        comment:
          "Nước dùng thanh ngọt từ xương cá, chả cá dai thơm không tanh.",
      },
      {
        id: "r4",
        user: "Thực khách 02",
        rating: "4,5",
        comment: "Tô đầy đặn, giá bình dân, rất đáng thử khi ghé Quy Nhơn.",
      },
    ],
  },
  {
    id: "3",
    name: "Hải sản ông A",
    category: "Hải sản",
    likes: "980",
    rating: 4.9,
    reviewCount: 2,
    address: "Đường Xuân Diệu, Quy Nhơn",
    image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600",
    lat: 13.7698,
    lng: 109.2281,
    reviews: [
      {
        id: "r5",
        user: "Thực khách 01",
        rating: "5,0",
        comment:
          "Hải sản tươi bắt tại bể, ốc hương rang muối ớt cực kỳ đậm đà.",
      },
      {
        id: "r6",
        user: "Thực khách 02",
        rating: "4,8",
        comment: "Ngồi ngay sát biển mát mẻ, giá niêm yết rõ ràng.",
      },
    ],
  },
];

export default function FreeFoodMap({
  onSelectPlace,
}: {
  onSelectPlace?: (place: PlaceDetail) => void;
}) {
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          setUserLocation({ latitude: 13.7829, longitude: 109.2196 });
          setLoading(false);
          return;
        }

        const lastKnown = await Location.getLastKnownPositionAsync({});
        if (lastKnown) {
          setUserLocation({
            latitude: lastKnown.coords.latitude,
            longitude: lastKnown.coords.longitude,
          });
          setLoading(false);
          return;
        }

        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        setUserLocation({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        });
      } catch (error) {
        console.log("Không lấy được GPS, dùng vị trí mặc định:", error);
        setUserLocation({ latitude: 13.7829, longitude: 109.2196 });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading || !userLocation) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#198762" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        mapType="standard"
        initialRegion={{
          latitude: 13.7765,
          longitude: 109.2236,
          latitudeDelta: 0.025,
          longitudeDelta: 0.025,
        }}
        showsUserLocation={true}
      >
        {SAMPLE_RESTAURANTS.map((place) => (
          <Marker
            key={place.id}
            coordinate={{ latitude: place.lat, longitude: place.lng }}
            pinColor="#198762"
            onPress={() => onSelectPlace && onSelectPlace(place)}
          />
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { width: "100%", height: "100%" },
  loader: { flex: 1, justifyContent: "center", alignItems: "center" },
});
