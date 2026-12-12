import React, { useEffect, useRef, useState } from "react";
import { View, StyleSheet, ActivityIndicator, Image } from "react-native";
import MapView, { Marker, Region } from "react-native-maps";
import * as Location from "expo-location";
import { PlaceDetail } from "./PlaceDetailSheet";

export interface MapPlace extends PlaceDetail {
  lat: number;
  lng: number;
  userId?: string;
}

interface FreeFoodMapProps {
  places?: MapPlace[];
  focusLocation?: { latitude: number; longitude: number } | null;
  onSelectPlace?: (place: MapPlace) => void;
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
    reviews: [],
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
    reviews: [],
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
    reviews: [],
  },
];

function FoodPhotoMarker({
  place,
  onPress,
}: {
  place: MapPlace;
  onPress: () => void;
}) {
  const [tracksViewChanges, setTracksViewChanges] = useState(true);

  return (
    <Marker
      coordinate={{ latitude: place.lat, longitude: place.lng }}
      onPress={onPress}
      tracksViewChanges={tracksViewChanges}
      anchor={{ x: 0.5, y: 0.5 }}
    >
      <View style={styles.markerRing}>
        <Image
          source={{ uri: place.image }}
          style={styles.markerAvatar}
          resizeMode="cover"
          onLoadEnd={() => setTracksViewChanges(false)}
        />
      </View>
    </Marker>
  );
}

export default function FreeFoodMap({
  places,
  focusLocation,
  onSelectPlace,
}: FreeFoodMapProps) {
  const mapRef = useRef<MapView | null>(null);
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const markersToRender = places ?? [];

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

  useEffect(() => {
    if (!loading && userLocation && focusLocation && mapRef.current) {
      const targetRegion: Region = {
        latitude: focusLocation.latitude,
        longitude: focusLocation.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };
      const timer = setTimeout(() => {
        mapRef.current?.animateToRegion(targetRegion, 700);
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [focusLocation, loading, userLocation]);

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
        ref={mapRef}
        style={styles.map}
        mapType="standard"
        initialRegion={{
          latitude: focusLocation?.latitude ?? userLocation.latitude,
          longitude: focusLocation?.longitude ?? userLocation.longitude,
          latitudeDelta: 0.025,
          longitudeDelta: 0.025,
        }}
        showsUserLocation={true}
      >
        {markersToRender.map((place) => (
          <FoodPhotoMarker
            key={place.id}
            place={place}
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
  markerRing: {
    width: 52,
    height: 52,
    borderRadius: 26,
    padding: 3,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: "#198762",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.5,
  },
  markerAvatar: {
    width: "100%",
    height: "100%",
    borderRadius: 23,
  },
});
