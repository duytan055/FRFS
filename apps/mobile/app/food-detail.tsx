import React, { useCallback, useEffect, useRef, useState } from "react";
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
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  deletePostReview,
  fetchAllFoodPosts,
  fetchFoodPostById,
  fetchPostReviews,
  FoodPostItem,
  PostReviewItem,
  uploadPostImage,
  upsertPostReview,
} from "../src/services/foodApi";

function getItemId(item: any): string {
  return String(item?.id || item?._id || item?.postId || "").trim();
}

export default function FoodDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const postId = String(id || "").trim();

  const inputRef = useRef<React.ElementRef<typeof TextInput>>(null);

  const [post, setPost] = useState<FoodPostItem | null>(null);
  const [reviews, setReviews] = useState<PostReviewItem[]>([]);
  const [reviewCount, setReviewCount] = useState<number>(0);
  const [avgRating, setAvgRating] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [text, setText] = useState<string>("");
  const [selectedRating, setSelectedRating] = useState<number>(5);
  const [pickedImageUri, setPickedImageUri] = useState<string>("");
  const [replyTarget, setReplyTarget] = useState<PostReviewItem | null>(null);

  useEffect(() => {
    void AsyncStorage.getItem("userId").then((uid) => {
      if (uid) setCurrentUserId(uid);
    });
  }, []);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  }, [router]);

  const loadDetail = useCallback(async () => {
    if (!postId) {
      setPost(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [postResult, reviewResult] = await Promise.allSettled([
        fetchFoodPostById(postId),
        fetchPostReviews(postId),
      ]);

      let resolvedPost: FoodPostItem | null =
        postResult.status === "fulfilled" ? postResult.value : null;

      if (!resolvedPost) {
        const allPosts = await fetchAllFoodPosts().catch(() => []);
        resolvedPost =
          allPosts.find((item) => getItemId(item) === postId) || null;
      }

      setPost(resolvedPost);

      if (reviewResult.status === "fulfilled") {
        setReviews(reviewResult.value.reviews || []);
        setReviewCount(reviewResult.value.reviewCount || 0);
        setAvgRating(reviewResult.value.avgRating || 0);
      } else {
        setReviews([]);
        setReviewCount(0);
        setAvgRating(0);
      }
    } catch (err: any) {
      Alert.alert("Lỗi", err?.message || "Không tải được chi tiết món ăn.");
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const focusComposer = (replyTo?: PostReviewItem | null) => {
    if (replyTo !== undefined) {
      setReplyTarget(replyTo);
    }
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const handlePickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Thông báo", "Cần cấp quyền truy cập thư viện ảnh.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setPickedImageUri(result.assets[0].uri);
      focusComposer();
    }
  };

  const handleSubmit = async () => {
    if (!postId || submitting) return;

    const cleanComment = text.trim();
    const ratingToSend = replyTarget ? null : selectedRating || 5;

    if (!cleanComment && !pickedImageUri && !ratingToSend) {
      return;
    }

    setSubmitting(true);
    try {
      let uploadedUrl: string | null = null;
      if (pickedImageUri) {
        uploadedUrl = await uploadPostImage(pickedImageUri);
      }

      await upsertPostReview(postId, {
        rating: ratingToSend,
        comment: cleanComment || null,
        imageUrl: uploadedUrl,
        parentId: replyTarget?.id || null,
      });

      setText("");
      setPickedImageUri("");
      setReplyTarget(null);
      setSelectedRating(5);

      const latest = await fetchPostReviews(postId);
      setReviews(latest.reviews);
      setReviewCount(latest.reviewCount);
      setAvgRating(latest.avgRating);
    } catch (err: any) {
      Alert.alert("Lỗi", err?.message || "Không gửi được đánh giá/bình luận.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (!postId) return;
    try {
      await deletePostReview(postId, reviewId);
      const latest = await fetchPostReviews(postId);
      setReviews(latest.reviews);
      setReviewCount(latest.reviewCount);
      setAvgRating(latest.avgRating);
    } catch (err: any) {
      Alert.alert("Lỗi", err?.message || "Không xóa được bình luận.");
    }
  };

  const rootReviews = reviews.filter((r) => !r.parentId);
  const repliesByParent = reviews.reduce<Record<string, PostReviewItem[]>>(
    (acc, item) => {
      if (item.parentId) {
        acc[item.parentId] = acc[item.parentId] || [];
        acc[item.parentId].push(item);
      }
      return acc;
    },
    {},
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#198762" />
      </SafeAreaView>
    );
  }

  if (!post) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.notFoundText}>Không tìm thấy món ăn.</Text>
        <TouchableOpacity onPress={handleBack} style={styles.backPill}>
          <Text style={styles.backPillText}>Quay lại</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const displayRating = avgRating > 0 ? avgRating : Number(post.rating || 5);

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 0}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity onPress={handleBack} style={styles.topBackBtn}>
            <Ionicons name="chevron-back" size={26} color="#1A1A1A" />
          </TouchableOpacity>

          {!!post.imageUrl && (
            <Image source={{ uri: post.imageUrl }} style={styles.heroImage} />
          )}

          <Text style={styles.title}>{post.name}</Text>

          <View style={styles.ratingSummaryRow}>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Ionicons
                  key={star}
                  name={
                    star <= Math.round(displayRating) ? "star" : "star-outline"
                  }
                  size={18}
                  color="#F59E0B"
                />
              ))}
            </View>
            <Text style={styles.ratingText}>
              {displayRating.toFixed(1)} · {reviewCount} đánh giá
            </Text>
          </View>

          {!!post.address && (
            <Text style={styles.addressText}>{post.address}</Text>
          )}
          {!!post.caption && (
            <Text style={styles.captionText}>{post.caption}</Text>
          )}

          <Text style={styles.sectionTitle}>Đánh giá và bình luận</Text>

          {rootReviews.length === 0 ? (
            <Text style={styles.emptyReview}>
              Chưa có đánh giá nào. Hãy là người đầu tiên!
            </Text>
          ) : (
            rootReviews.map((item) => {
              const childReplies = repliesByParent[item.id] || [];
              const isOwner = Boolean(
                currentUserId && item.userId === currentUserId,
              );

              return (
                <View key={item.id} style={styles.reviewBlock}>
                  <View style={styles.reviewHeader}>
                    <View style={styles.avatarCircle} />
                    <View style={styles.reviewBody}>
                      <View style={styles.nameStarRow}>
                        <Text style={styles.authorName}>
                          {item.authorName || "Người dùng"}
                        </Text>
                        {typeof item.rating === "number" && item.rating > 0 && (
                          <Text style={styles.itemStar}>★ {item.rating}</Text>
                        )}
                      </View>

                      {!!item.comment && (
                        <Text style={styles.commentText}>{item.comment}</Text>
                      )}

                      {!!item.imageUrl && (
                        <Image
                          source={{ uri: item.imageUrl }}
                          style={styles.reviewImage}
                        />
                      )}

                      <View style={styles.actionRow}>
                        <TouchableOpacity onPress={() => focusComposer(item)}>
                          <Text style={styles.actionText}>Trả lời</Text>
                        </TouchableOpacity>
                        {isOwner && (
                          <TouchableOpacity
                            onPress={() => void handleDeleteReview(item.id)}
                          >
                            <Text style={styles.deleteText}>Xóa</Text>
                          </TouchableOpacity>
                        )}
                      </View>

                      {childReplies.map((reply) => {
                        const isReplyOwner = Boolean(
                          currentUserId && reply.userId === currentUserId,
                        );
                        return (
                          <View key={reply.id} style={styles.replyItem}>
                            <Text style={styles.replyAuthor}>
                              {reply.authorName || "Người dùng"}
                            </Text>
                            {!!reply.comment && (
                              <Text style={styles.commentText}>
                                {reply.comment}
                              </Text>
                            )}
                            {!!reply.imageUrl && (
                              <Image
                                source={{ uri: reply.imageUrl }}
                                style={styles.reviewImage}
                              />
                            )}
                            <View style={styles.actionRow}>
                              <TouchableOpacity
                                onPress={() => focusComposer(item)}
                              >
                                <Text style={styles.actionText}>Trả lời</Text>
                              </TouchableOpacity>
                              {isReplyOwner && (
                                <TouchableOpacity
                                  onPress={() =>
                                    void handleDeleteReview(reply.id)
                                  }
                                >
                                  <Text style={styles.deleteText}>Xóa</Text>
                                </TouchableOpacity>
                              )}
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>

        <View style={styles.bottomWrapper}>
          {replyTarget && (
            <View style={styles.contextBanner}>
              <Text style={styles.contextBannerText} numberOfLines={1}>
                Đang trả lời {replyTarget.authorName || "bình luận"}
              </Text>
              <TouchableOpacity onPress={() => setReplyTarget(null)}>
                <Ionicons name="close" size={16} color="#666" />
              </TouchableOpacity>
            </View>
          )}

          {!!pickedImageUri && (
            <View style={styles.previewRow}>
              <Image
                source={{ uri: pickedImageUri }}
                style={styles.pickedPreview}
              />
              <TouchableOpacity onPress={() => setPickedImageUri("")}>
                <Ionicons name="close-circle" size={20} color="#DC2626" />
              </TouchableOpacity>
            </View>
          )}

          {!replyTarget && (
            <View style={styles.starSelectorRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity
                  key={star}
                  onPress={() => setSelectedRating(star)}
                  hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                >
                  <Ionicons
                    name={star <= selectedRating ? "star" : "star-outline"}
                    size={18}
                    color="#F59E0B"
                  />
                </TouchableOpacity>
              ))}
              <Text style={styles.starHint}>{selectedRating} sao</Text>
            </View>
          )}

          <View style={styles.bottomBar}>
            <TouchableOpacity
              onPress={() => void handlePickImage()}
              style={styles.imageBtn}
              activeOpacity={0.75}
            >
              <Ionicons name="image-outline" size={22} color="#1A1A1A" />
            </TouchableOpacity>

            <TextInput
              ref={inputRef}
              style={styles.bottomInput}
              placeholder={
                replyTarget
                  ? `Trả lời ${replyTarget.authorName || "..."}`
                  : "Thêm đánh giá...."
              }
              placeholderTextColor="#888"
              value={text}
              onChangeText={setText}
              returnKeyType="send"
              onSubmitEditing={() => void handleSubmit()}
            />

            <TouchableOpacity
              onPress={() => void handleSubmit()}
              disabled={submitting}
              style={styles.sendBtn}
              activeOpacity={0.8}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="send" size={17} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  flex: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 20,
  },
  notFoundText: { fontSize: 15, color: "#555", marginBottom: 12 },
  backPill: {
    backgroundColor: "#198762",
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
  },
  backPillText: { color: "#FFF", fontWeight: "600" },
  scrollContent: { paddingHorizontal: 18, paddingBottom: 24 },
  topBackBtn: { paddingVertical: 8, alignSelf: "flex-start" },
  heroImage: {
    width: "100%",
    height: 210,
    borderRadius: 16,
    backgroundColor: "#EEE",
    marginBottom: 14,
  },
  title: { fontSize: 22, fontWeight: "800", color: "#1A1A1A" },
  ratingSummaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 6,
    marginBottom: 8,
  },
  starsRow: { flexDirection: "row", gap: 2 },
  ratingText: { fontSize: 14, fontWeight: "600", color: "#198762" },
  addressText: { fontSize: 13, color: "#666", marginBottom: 4 },
  captionText: { fontSize: 14, color: "#333", marginBottom: 12 },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1A1A1A",
    marginTop: 8,
    marginBottom: 10,
  },
  emptyReview: { fontSize: 13, color: "#777", paddingVertical: 8 },
  reviewBlock: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  reviewHeader: { flexDirection: "row", gap: 10 },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#E5E7EB",
  },
  reviewBody: { flex: 1 },
  nameStarRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  authorName: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },
  itemStar: { fontSize: 12, fontWeight: "700", color: "#D97706" },
  commentText: { fontSize: 14, color: "#374151", marginTop: 3 },
  reviewImage: {
    width: 140,
    height: 100,
    borderRadius: 10,
    marginTop: 8,
    backgroundColor: "#EEE",
  },
  actionRow: { flexDirection: "row", gap: 16, marginTop: 6 },
  actionText: { fontSize: 12, fontWeight: "600", color: "#6B7280" },
  deleteText: { fontSize: 12, fontWeight: "600", color: "#DC2626" },
  replyItem: {
    marginTop: 10,
    paddingLeft: 12,
    borderLeftWidth: 2,
    borderLeftColor: "#E5E7EB",
  },
  replyAuthor: { fontSize: 13, fontWeight: "700", color: "#1F2937" },
  bottomWrapper: {
    borderTopWidth: 1,
    borderTopColor: "#EFEFEF",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 8,
  },
  contextBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginBottom: 6,
  },
  contextBannerText: { fontSize: 12, color: "#374151", flex: 1 },
  previewRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  pickedPreview: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: "#EEE",
  },
  starSelectorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  starHint: { fontSize: 12, color: "#6B7280", marginLeft: 6 },
  bottomBar: { flexDirection: "row", alignItems: "center", gap: 8 },
  imageBtn: { padding: 6 },
  bottomInput: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    borderRadius: 22,
    paddingHorizontal: 14,
    height: 40,
    fontSize: 14,
    color: "#1A1A1A",
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#198762",
    alignItems: "center",
    justifyContent: "center",
  },
});
