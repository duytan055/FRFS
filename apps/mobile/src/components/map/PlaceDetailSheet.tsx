import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Image,
  StyleSheet,
  Dimensions,
  Animated,
  PanResponder,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

const SNAP_FULL = SCREEN_HEIGHT * 0.08;
const SNAP_HALF = SCREEN_HEIGHT * 0.5;
const SNAP_CLOSED = SCREEN_HEIGHT;

export interface PlaceDetail {
  id: string;
  name: string;
  category: string;
  likes: string;
  rating: number;
  reviewCount: number;
  address: string;
  image: string;
  reviews: { id: string; user: string; rating: string; comment: string }[];
}

interface Props {
  place: PlaceDetail | null;
  onClose: () => void;
}

export default function PlaceDetailSheet({ place, onClose }: Props) {
  const translateY = useRef(new Animated.Value(SNAP_CLOSED)).current;
  const currentSnap = useRef(SNAP_CLOSED);
  const [isExpanded, setIsExpanded] = useState(false);

  const animateTo = (toValue: number, callback?: () => void) => {
    currentSnap.current = toValue;
    setIsExpanded(toValue === SNAP_FULL);
    Animated.spring(translateY, {
      toValue,
      useNativeDriver: true,
      bounciness: 4,
      speed: 14,
    }).start(callback);
  };

  const handleClose = () => {
    animateTo(SNAP_CLOSED, () => {
      onClose();
    });
  };

  useEffect(() => {
    if (place) {
      animateTo(SNAP_HALF);
    } else {
      animateTo(SNAP_CLOSED);
    }
  }, [place]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 8,
      onPanResponderMove: (_, gesture) => {
        const nextY = currentSnap.current + gesture.dy;
        if (nextY >= SNAP_FULL) {
          translateY.setValue(nextY);
        }
      },
      onPanResponderRelease: (_, gesture) => {
        const endY = currentSnap.current + gesture.dy;

        if (gesture.dy < -60 || endY < SCREEN_HEIGHT * 0.3) {
          animateTo(SNAP_FULL);
        } else if (gesture.dy > 90 && currentSnap.current === SNAP_HALF) {
          handleClose();
        } else if (gesture.dy > 60 && currentSnap.current === SNAP_FULL) {
          animateTo(SNAP_HALF);
        } else {
          animateTo(currentSnap.current);
        }
      },
    }),
  ).current;

  if (!place) return null;

  return (
    <Animated.View
      style={[styles.sheetContainer, { transform: [{ translateY }] }]}
    >
      {/* Thanh kéo + Tiêu đề + Nút đóng rõ nét */}
      <View {...panResponder.panHandlers} style={styles.dragArea}>
        <View style={styles.dragHandle} />

        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>
            {isExpanded ? "Chi tiết món ăn" : place.category}
          </Text>

          <View style={styles.headerActions}>
            {isExpanded && (
              <TouchableOpacity
                style={styles.collapseBtn}
                onPress={() => animateTo(SNAP_HALF)}
                activeOpacity={0.75}
              >
                <Ionicons name="chevron-down" size={20} color="#198762" />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={handleClose}
              activeOpacity={0.75}
            >
              <Ionicons name="close" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <ScrollView
        scrollEnabled={isExpanded}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <Image source={{ uri: place.image }} style={styles.coverImage} />

        <Text style={styles.placeName}>{place.name}</Text>

        <View style={styles.ratingRow}>
          <Ionicons name="star" size={16} color="#198762" />
          <Text style={styles.ratingScore}>{place.rating.toFixed(1)} / 5</Text>
          <Text style={styles.reviewCount}>
            {place.reviewCount} đánh giá mẫu
          </Text>
        </View>

        <Text style={styles.addressText}>Địa chỉ: {place.address}</Text>

        {!isExpanded && (
          <TouchableOpacity
            style={styles.pullUpHint}
            activeOpacity={0.8}
            onPress={() => animateTo(SNAP_FULL)}
          >
            <Text style={styles.pullUpText}>
              Kéo lên để xem món và đánh giá
            </Text>
          </TouchableOpacity>
        )}

        <View style={styles.divider} />
        <Text style={styles.sectionTitle}>Đánh giá và bình luận</Text>
        <Text style={styles.sectionSub}>
          {place.reviews.length} đánh giá bên dưới là nội dung minh họa.
        </Text>

        {place.reviews.map((rev) => (
          <View key={rev.id} style={styles.reviewCard}>
            <View style={styles.reviewTop}>
              <Text style={styles.reviewerName}>{rev.user}</Text>
              <View style={styles.reviewStarBox}>
                <Text style={styles.reviewStarText}>{rev.rating}</Text>
                <Ionicons name="star" size={13} color="#198762" />
              </View>
            </View>
            <Text style={styles.reviewBody}>{rev.comment}</Text>
          </View>
        ))}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheetContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    height: SCREEN_HEIGHT,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 25,
    zIndex: 100,
  },
  dragArea: {
    paddingTop: 10,
    paddingBottom: 8,
    paddingHorizontal: 20,
    alignItems: "center",
  },
  dragHandle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#D0D0D0",
    marginBottom: 8,
  },
  headerRow: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#198762",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  collapseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#E6F4EF",
    justifyContent: "center",
    alignItems: "center",
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#a3a1a171",
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 140,
  },
  coverImage: {
    width: "100%",
    height: 165,
    borderRadius: 16,
    backgroundColor: "#EEE",
    marginBottom: 14,
  },
  placeName: {
    fontSize: 22,
    fontWeight: "800",
    color: "#1A1A1A",
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginVertical: 6,
  },
  ratingScore: {
    fontSize: 14,
    fontWeight: "700",
    color: "#198762",
  },
  reviewCount: {
    fontSize: 13,
    color: "#777",
    marginLeft: 6,
  },
  addressText: {
    fontSize: 13,
    color: "#666",
    marginBottom: 14,
  },
  pullUpHint: {
    backgroundColor: "#E8F5F0",
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 4,
  },
  pullUpText: {
    color: "#198762",
    fontWeight: "700",
    fontSize: 13,
  },
  divider: {
    height: 1,
    backgroundColor: "#EEEEEE",
    marginVertical: 18,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#1A1A1A",
  },
  sectionSub: {
    fontSize: 12,
    color: "#888",
    marginTop: 3,
    marginBottom: 14,
  },
  reviewCard: {
    backgroundColor: "#F4F6F5",
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  reviewTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  reviewerName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1A1A1A",
  },
  reviewStarBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  reviewStarText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#198762",
  },
  reviewBody: {
    fontSize: 13,
    color: "#444",
    lineHeight: 19,
  },
});
