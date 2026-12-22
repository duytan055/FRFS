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
  Linking,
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
  PostImageSource,
  PostImageValidationError,
  PostReviewItem,
  uploadPostImage,
  upsertPostReview,
  togglePostReviewLike,
  validatePostImage,
} from "../src/services/foodApi";
import { isAccountLockedError } from "../src/services/api";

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
  const [galleryWidth, setGalleryWidth] = useState(0);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [text, setText] = useState<string>("");
  const [selectedRating, setSelectedRating] = useState<number>(0);
  const [pickedImage, setPickedImage] = useState<PostImageSource | null>(null);
  const [replyTarget, setReplyTarget] = useState<PostReviewItem | null>(null);
  const [likingReviewIds, setLikingReviewIds] = useState<Set<string>>(
    () => new Set(),
  );
  const likingReviewIdsRef = useRef(new Set<string>());
  const hasRatedAlready = reviews.some(
    (review) =>
      review.userId === currentUserId &&
      typeof review.rating === "number" &&
      review.rating >= 1 &&
      review.rating <= 5,
  );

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

  const handleDirections = useCallback(async () => {
    if (!post) return;
    const hasCoordinates =
      Number.isFinite(post.latitude) && Number.isFinite(post.longitude);
    const destination = hasCoordinates
      ? `${post.latitude},${post.longitude}`
      : post.address || post.name;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
      destination,
    )}&travelmode=driving`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert("Không thể mở bản đồ", "Vui lòng thử lại sau.");
    }
  }, [post]);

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
      if (isAccountLockedError(err)) return;
      Alert.alert(
        "Không tải được thông tin",
        "Vui lòng kiểm tra kết nối mạng rồi thử lại.",
      );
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
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Thông báo", "Cần cấp quyền truy cập thư viện ảnh.");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.8,
      });

      const asset = result.assets?.[0];
      if (!result.canceled && asset?.uri) {
        validatePostImage(asset);
        setPickedImage({
          uri: asset.uri,
          fileName: asset.fileName,
          mimeType: asset.mimeType,
          fileSize: asset.fileSize,
        });
        focusComposer();
      }
    } catch (error) {
      Alert.alert(
        "Ảnh chưa hợp lệ",
        error instanceof PostImageValidationError
          ? error.message
          : "Không thể chọn ảnh. Vui lòng kiểm tra quyền truy cập rồi thử lại.",
      );
    }
  };

  const handleSubmit = async () => {
    if (!postId || submitting) return;

    const cleanComment = text.trim();
    const ratingToSend =
      replyTarget || hasRatedAlready ? null : selectedRating;

    if (!cleanComment) {
      Alert.alert("Thiếu bình luận", "Vui lòng nhập nội dung bình luận.");
      return;
    }
    if (!pickedImage) {
      Alert.alert("Thiếu ảnh", "Vui lòng chọn ảnh cho đánh giá hoặc bình luận.");
      return;
    }
    if (!replyTarget && !hasRatedAlready && !ratingToSend) {
      Alert.alert("Chưa chọn số sao", "Vui lòng chọn số sao từ 1 đến 5.");
      return;
    }

    setSubmitting(true);
    try {
      let uploadedUrl: string;
      try {
        uploadedUrl = await uploadPostImage(pickedImage);
      } catch (err: any) {
        if (isAccountLockedError(err)) return;
        Alert.alert(
          "Tải ảnh chưa thành công",
          "Không thể tải ảnh lên lúc này. Vui lòng kiểm tra kết nối mạng và thử lại.",
          [
            { text: "Để sau", style: "cancel" },
            { text: "Thử lại", onPress: () => void handleSubmit() },
          ],
        );
        return;
      }

      await upsertPostReview(postId, {
        rating: ratingToSend,
        comment: cleanComment,
        imageUrl: uploadedUrl,
        parentId: replyTarget?.id || null,
      });

      setText("");
      setPickedImage(null);
      setReplyTarget(null);
      setSelectedRating(0);

      const latest = await fetchPostReviews(postId);
      setReviews(latest.reviews);
      setReviewCount(latest.reviewCount);
      setAvgRating(latest.avgRating);
    } catch (err: any) {
      if (isAccountLockedError(err)) return;
      Alert.alert(
        "Chưa gửi được bình luận",
        "Vui lòng kiểm tra kết nối và thử gửi lại.",
      );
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
      if (isAccountLockedError(err)) return;
      Alert.alert("Chưa xóa được bình luận", "Vui lòng thử lại sau.");
    }
  };

  const handleToggleLike = async (review: PostReviewItem) => {
    if (!postId || review.moderationStatus === "PENDING") return;
    if (likingReviewIdsRef.current.has(review.id)) return;

    likingReviewIdsRef.current.add(review.id);
    setLikingReviewIds((current) => new Set(current).add(review.id));
    try {
      const likeState = await togglePostReviewLike(postId, review.id);
      setReviews((current) =>
        current.map((item) =>
          item.id === review.id ? { ...item, ...likeState } : item,
        ),
      );
    } catch (error) {
      if (isAccountLockedError(error)) return;
      const message =
        error instanceof Error
          ? error.message
          : "Không thể cập nhật lượt thích. Vui lòng thử lại.";
      const requiresLogin = /đăng nhập|token không hợp lệ|hết hạn/i.test(
        message,
      );
      Alert.alert(
        "Chưa cập nhật lượt thích",
        message,
        requiresLogin
          ? [
              { text: "Để sau", style: "cancel" },
              {
                text: "Đăng nhập",
                onPress: () => router.push("/(auth)/login"),
              },
            ]
          : undefined,
      );
    } finally {
      likingReviewIdsRef.current.delete(review.id);
      setLikingReviewIds((current) => {
        const next = new Set(current);
        next.delete(review.id);
        return next;
      });
    }
  };

  const renderLikeButton = (review: PostReviewItem) => {
    if (review.moderationStatus === "PENDING") return null;
    const likedByMe = Boolean(review.likedByMe);
    return (
      <TouchableOpacity
        style={styles.likeButton}
        disabled={likingReviewIds.has(review.id)}
        onPress={() => void handleToggleLike(review)}
        accessibilityRole="button"
        accessibilityLabel={likedByMe ? "Bỏ thích bình luận" : "Thích bình luận"}
      >
        <Ionicons
          name={likedByMe ? "heart" : "heart-outline"}
          size={15}
          color={likedByMe ? "#DC2626" : "#6B7280"}
        />
        <Text style={styles.likeText}>{review.likeCount ?? 0}</Text>
      </TouchableOpacity>
    );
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

  const displayRating = avgRating > 0 ? avgRating : Number(post.rating || 0);
  const storedPostPhotos = (post.imageUrls || []).filter(
    (url) => typeof url === "string" && url.trim(),
  );
  const postPhotos =
    storedPostPhotos.length > 0
      ? storedPostPhotos
      : post.imageUrl
        ? [post.imageUrl]
        : [];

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

          {postPhotos.length > 0 && (
            <>
              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={postPhotos.length > 1}
                style={styles.photoGallery}
                onLayout={(event) =>
                  setGalleryWidth(event.nativeEvent.layout.width)
                }
                onMomentumScrollEnd={(event) => {
                  if (galleryWidth > 0) {
                    setActivePhotoIndex(
                      Math.round(
                        event.nativeEvent.contentOffset.x / galleryWidth,
                      ),
                    );
                  }
                }}
              >
                {postPhotos.map((imageUrl, index) => (
                  <Image
                    key={`${imageUrl}-${index}`}
                    source={{ uri: imageUrl }}
                    style={[
                      styles.heroImage,
                      galleryWidth > 0 && { width: galleryWidth },
                    ]}
                  />
                ))}
              </ScrollView>
              {postPhotos.length > 1 && (
                <Text style={styles.photoCount}>
                  {activePhotoIndex + 1} / {postPhotos.length}
                </Text>
              )}
            </>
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
          {!!post.category && (
            <Text style={styles.categoryText}>Danh mục: {post.category}</Text>
          )}
          {typeof post.price === "number" && (
            <Text style={styles.priceText}>
              Giá tham khảo: {post.price.toLocaleString("vi-VN")}đ
            </Text>
          )}
          {!!post.caption && (
            <Text style={styles.captionText}>{post.caption}</Text>
          )}
          <TouchableOpacity
            style={styles.directionsButton}
            activeOpacity={0.8}
            onPress={() => void handleDirections()}
          >
            <Ionicons name="navigate" size={18} color="#FFFFFF" />
            <Text style={styles.directionsButtonText}>Chỉ đường</Text>
          </TouchableOpacity>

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
                        {renderLikeButton(item)}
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
                              {renderLikeButton(reply)}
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

          {!!pickedImage && (
            <View style={styles.previewRow}>
              <Image
                source={{ uri: pickedImage.uri }}
                style={styles.pickedPreview}
              />
              <TouchableOpacity onPress={() => setPickedImage(null)}>
                <Ionicons name="close-circle" size={20} color="#DC2626" />
              </TouchableOpacity>
            </View>
          )}

          {!replyTarget && !hasRatedAlready && (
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
              <Text style={styles.starHint}>
                {selectedRating ? `${selectedRating} sao` : "Chọn số sao"}
              </Text>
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
                  : hasRatedAlready
                    ? "Viết bình luận nối tiếp..."
                    : "Viết bình luận đánh giá..."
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
  photoGallery: { width: "100%" },
  heroImage: {
    width: "100%",
    height: 210,
    borderRadius: 16,
    backgroundColor: "#EEE",
    marginBottom: 14,
  },
  photoCount: {
    alignSelf: "center",
    color: "#666",
    fontSize: 12,
    marginTop: -8,
    marginBottom: 10,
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
  categoryText: { fontSize: 13, color: "#666", marginBottom: 4 },
  priceText: {
    color: "#198762",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 8,
  },
  captionText: { fontSize: 14, color: "#333", marginBottom: 12 },
  directionsButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 7,
    borderRadius: 20,
    backgroundColor: "#198762",
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginBottom: 8,
  },
  directionsButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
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
  likeButton: { flexDirection: "row", alignItems: "center", gap: 4 },
  likeText: { fontSize: 12, fontWeight: "600", color: "#6B7280" },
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
