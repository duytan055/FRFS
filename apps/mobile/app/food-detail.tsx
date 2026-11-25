import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { FOOD_ITEMS, ReviewItem } from "../src/constants/foodData";

export default function FoodDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();

  const item = FOOD_ITEMS.find((f) => f.id === id) || FOOD_ITEMS[0];

  const [liked, setLiked] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [reviews, setReviews] = useState<ReviewItem[]>(item.reviews);

  const handleAddReview = () => {
    if (!commentText.trim()) return;
    const newRev: ReviewItem = {
      id: Date.now().toString(),
      user: "Bạn",
      comment: commentText.trim(),
      likes: 0,
    };
    setReviews([newRev, ...reviews]);
    setCommentText("");
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Nút quay lại */}
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
          >
            <Ionicons name="chevron-back" size={24} color="#1A1A1A" />
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Ảnh đại diện lớn */}
          <Image source={{ uri: item.image }} style={styles.heroImage} />

          {/* Tên món / quán */}
          <Text style={styles.title}>{item.name}</Text>

          {/* Hàng sao đánh giá + lượt đánh giá + nút tim */}
          <View style={styles.ratingRow}>
            <View style={styles.starsLeft}>
              {Array.from({ length: 5 }).map((_, idx) => (
                <Ionicons key={idx} name="star" size={18} color="#FFD233" />
              ))}
              <Text style={styles.reviewCountText}>
                · {reviews.length || item.reviewCount} đánh giá
              </Text>
            </View>

            <TouchableOpacity onPress={() => setLiked(!liked)}>
              <Ionicons
                name={liked ? "heart" : "heart-outline"}
                size={22}
                color={liked ? "#E53935" : "#1A1A1A"}
              />
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionHeading}>Đánh giá và bình luận</Text>

          {/* Danh sách bình luận */}
          {reviews.map((rev) => (
            <View key={rev.id} style={styles.reviewRow}>
              <View style={styles.avatarCircle} />
              <View style={styles.reviewBody}>
                <Text style={styles.reviewerName}>{rev.user}</Text>
                <Text style={styles.reviewComment}>{rev.comment}</Text>
                <View style={styles.reviewActions}>
                  <Ionicons name="heart-outline" size={13} color="#777" />
                  <Text style={styles.actionMeta}>
                    {rev.likes} lượt thích · Trả lời
                  </Text>
                </View>
              </View>
            </View>
          ))}
        </ScrollView>

        {/* Thanh nhập đánh giá dưới đáy */}
        <View style={styles.bottomInputBar}>
          <TouchableOpacity style={styles.photoBtn}>
            <Ionicons name="image-outline" size={24} color="#1A1A1A" />
          </TouchableOpacity>

          <View style={styles.inputPill}>
            <TextInput
              style={styles.input}
              placeholder="Thêm đánh giá...."
              placeholderTextColor="#777"
              value={commentText}
              onChangeText={setCommentText}
              onSubmitEditing={handleAddReview}
              returnKeyType="send"
            />
            {commentText.trim().length > 0 && (
              <TouchableOpacity onPress={handleAddReview}>
                <Ionicons name="send" size={18} color="#198762" />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  topBar: { paddingHorizontal: 16, paddingVertical: 8 },
  backBtn: { width: 36, height: 36, justifyContent: "center" },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 90 },
  heroImage: {
    width: "100%",
    height: 195,
    borderRadius: 16,
    backgroundColor: "#EEE",
    marginBottom: 14,
  },
  title: { fontSize: 22, fontWeight: "800", color: "#1A1A1A" },
  ratingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 18,
  },
  starsLeft: { flexDirection: "row", alignItems: "center", gap: 4 },
  reviewCountText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#198762",
    marginLeft: 6,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: "800",
    color: "#1A1A1A",
    marginBottom: 14,
  },
  reviewRow: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#DCDCDC",
  },
  reviewBody: { flex: 1 },
  reviewerName: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },
  reviewComment: { fontSize: 13, color: "#333", lineHeight: 18, marginTop: 4 },
  reviewActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
  },
  actionMeta: { fontSize: 11, color: "#777" },
  bottomInputBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    backgroundColor: "#FFFFFF",
    gap: 10,
  },
  photoBtn: { padding: 4 },
  inputPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EAEAEA",
    borderRadius: 22,
    height: 42,
    paddingHorizontal: 16,
  },
  input: { flex: 1, fontSize: 13, color: "#1A1A1A" },
});
