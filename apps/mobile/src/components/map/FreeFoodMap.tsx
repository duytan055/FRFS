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
}

function FoodPhotoMarker({
  place,
  isHighlighted,
  onPress,
}: {
  place: MapPlace;
  isHighlighted: boolean;
  onPress: () => void;
}) {
  const [tracksViewChanges, setTracksViewChanges] = useState(true);

  useEffect(() => {
    setTracksViewChanges(true);
    const timer = setTimeout(() => {
      setTracksViewChanges(false);
    }, 600);
    return () => clearTimeout(timer);
  }, [isHighlighted, place.image]);

  return (
    <Marker
      coordinate={{ latitude: place.lat, longitude: place.lng }}
      onPress={onPress}
      tracksViewChanges={isHighlighted || tracksViewChanges}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={isHighlighted ? 50 : 1}
    >
      <View
        style={[
          styles.markerRing,
          isHighlighted && styles.markerRingHighlighted,
        ]}
      >
        {!!place.image && (
          <Image
            source={{ uri: place.image }}
            style={[
              styles.markerAvatar,
              isHighlighted && styles.markerAvatarHighlighted,
            ]}
            resizeMode="cover"
            onLoadEnd={() => {
              if (!isHighlighted) {
                setTracksViewChanges(false);
              }
            }}
          />
        )}
      </View>
    </Marker>
  );
}

export default function FreeFoodMap({
  places,
  focusLocation,
  highlightedPlaceId,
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
    if (
      !loading &&
      focusLocation &&
      Number.isFinite(focusLocation.latitude) &&
      Number.isFinite(focusLocation.longitude) &&
      mapRef.current
    ) {
      const targetRegion: Region = {
        latitude: focusLocation.latitude,
        longitude: focusLocation.longitude,
        latitudeDelta: 0.008,
        longitudeDelta: 0.008,
      };
      const timer = setTimeout(() => {
        mapRef.current?.animateToRegion(targetRegion, 700);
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
            isHighlighted={highlightedPlaceId === place.id}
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
  markerRingHighlighted: {
    width: 68,
    height: 68,
    borderRadius: 34,
    padding: 4,
    backgroundColor: "#FFFBEB",
    borderWidth: 3.5,
    borderColor: "#F59E0B",
    elevation: 10,
    shadowColor: "#F59E0B",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 6,
  },
  markerAvatar: {
    width: "100%",
    height: "100%",
    borderRadius: 23,
  },
  markerAvatarHighlighted: {
    borderRadius: 30,
  },
});
