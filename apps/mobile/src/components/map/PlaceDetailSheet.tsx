import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
  TextInput,
  ActivityIndicator,
  Alert,
  Linking,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  deletePostReview,
  fetchPostReviews,
  PostReviewItem,
  uploadPostImage,
  upsertPostReview,
  PostImageSource,
  PostImageValidationError,
  validatePostImage,
  togglePostReviewLike,
} from "../../services/foodApi";
import { isAccountLockedError } from "../../services/api";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");
const SHEET_NAV_CLEARANCE = 100;
const SHEET_HEIGHT = SCREEN_HEIGHT - SHEET_NAV_CLEARANCE;
const SNAP_FULL = SHEET_HEIGHT * 0.08;
const SNAP_HALF = SHEET_HEIGHT * 0.5;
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
  imageUrls?: string[];
  price?: number | null;
  caption?: string | null;
  lat?: number;
  lng?: number;
  reviews?: { id: string; user: string; rating: string; comment: string }[];
}

// Mở Google Maps chỉ đường từ vị trí hiện tại tới quán.
// Link chuẩn của Google: có app thì mở app, không có thì mở trình duyệt. Miễn phí, không cần API key.
const openDirections = async (place: PlaceDetail) => {
  const hasCoords =
    Number.isFinite(place.lat) && Number.isFinite(place.lng);
  const destination = hasCoords
    ? `${place.lat},${place.lng}`
    : place.address || place.name;
  const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    destination,
  )}&travelmode=driving`;
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert("Không thể mở bản đồ", "Vui lòng thử lại sau.");
  }
};

interface Props {
  place: PlaceDetail | null;
  currentUserId?: string | null;
  onClose: () => void;
  onReviewChanged?: () => void;
}

interface ThreadedReviewGroup {
  root: PostReviewItem;
  replies: PostReviewItem[];
}

export default function PlaceDetailSheet({
  place,
  currentUserId,
  onClose,
  onReviewChanged,
}: Props) {
  const router = useRouter();
  const translateY = useRef(new Animated.Value(SNAP_CLOSED)).current;
  const currentSnap = useRef(SNAP_CLOSED);
  const [isExpanded, setIsExpanded] = useState(false);

  const [resolvedUserId, setResolvedUserId] = useState<string | null>(
    currentUserId ?? null,
  );

  const [reviews, setReviews] = useState<PostReviewItem[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [displayRating, setDisplayRating] = useState<number>(0);
  const [displayCount, setDisplayCount] = useState<number>(0);
  const [coverGalleryWidth, setCoverGalleryWidth] = useState(0);
  const [activeCoverImageIndex, setActiveCoverImageIndex] = useState(0);

  const [selectedStars, setSelectedStars] = useState<number>(0);
  const [commentText, setCommentText] = useState<string>("");
  const [comparisonImageUrl, setComparisonImageUrl] = useState<string | null>(
    null,
  );
  const [replyTarget, setReplyTarget] = useState<PostReviewItem | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [openMenuReviewId, setOpenMenuReviewId] = useState<string | null>(null);
  const [likingReviewIds, setLikingReviewIds] = useState<Set<string>>(
    () => new Set(),
  );
  const likingReviewIdsRef = useRef(new Set<string>());
  const placePhotos = useMemo(() => {
    const storedPhotos = (place?.imageUrls || []).filter(
      (url) => typeof url === "string" && url.trim(),
    );
    return storedPhotos.length > 0
      ? storedPhotos
      : place?.image
        ? [place.image]
        : [];
  }, [place]);

  useEffect(() => {
    let mounted = true;

    const syncUserId = async () => {
      if (currentUserId && currentUserId.trim()) {
        if (mounted) setResolvedUserId(currentUserId.trim());
        return;
      }

      try {
        const directId = await AsyncStorage.getItem("userId");
        if (directId && directId.trim()) {
          if (mounted) setResolvedUserId(directId.trim());
          return;
        }

        const rawUser = await AsyncStorage.getItem("user");
        if (rawUser) {
          const parsed = JSON.parse(rawUser);
          const idFromObj = parsed?.id || parsed?.userId || parsed?._id;
          if (idFromObj && mounted) {
            setResolvedUserId(String(idFromObj));
            return;
          }
        }

        if (mounted) setResolvedUserId(null);
      } catch {
        if (mounted) setResolvedUserId(null);
      }
    };

    void syncUserId();
    return () => {
      mounted = false;
    };
  }, [currentUserId, place?.id]);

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
    setReplyTarget(null);
    setOpenMenuReviewId(null);
    animateTo(SNAP_CLOSED, () => {
      onClose();
    });
  };

  const loadReviews = useCallback(async (targetPlace: PlaceDetail) => {
    setLoadingReviews(true);
    try {
      const res = await fetchPostReviews(targetPlace.id);
      setReviews(res.reviews);
      setDisplayCount(res.reviewCount);
      setDisplayRating(
        res.reviewCount > 0 ? res.avgRating : targetPlace.rating || 0,
      );
    } catch {
      setReviews([]);
      setDisplayCount(targetPlace.reviewCount || 0);
      setDisplayRating(targetPlace.rating || 0);
    } finally {
      setLoadingReviews(false);
    }
  }, []);

  useEffect(() => {
    if (place) {
      setDisplayRating(place.rating || 0);
      setDisplayCount(place.reviewCount || 0);
      setActiveCoverImageIndex(0);
      setSelectedStars(0);
      setCommentText("");
      setComparisonImageUrl(null);
      setReplyTarget(null);
      setOpenMenuReviewId(null);
      animateTo(SNAP_HALF);
      void loadReviews(place);
    } else {
      setReplyTarget(null);
      animateTo(SNAP_CLOSED);
    }
  }, [place, loadReviews]);

  const myExistingRatingItem = useMemo(() => {
    if (!resolvedUserId) return null;
    return (
      reviews.find(
        (r) =>
          r.userId === resolvedUserId &&
          typeof r.rating === "number" &&
          r.rating >= 1 &&
          r.rating <= 5,
      ) || null
    );
  }, [reviews, resolvedUserId]);

  const hasRatedAlready = Boolean(myExistingRatingItem);

  const threadedGroups = useMemo<ThreadedReviewGroup[]>(() => {
    const groups: ThreadedReviewGroup[] = [];
    const rootByUser = new Map<string, ThreadedReviewGroup>();
    const rootById = new Map<string, ThreadedReviewGroup>();

    for (const item of reviews) {
      const isReply = Boolean(item.parentId);
      const targetGroup =
        (item.parentId ? rootById.get(item.parentId) : undefined) ||
        (isReply ? rootByUser.get(item.userId) : undefined);

      if (isReply && targetGroup) {
        targetGroup.replies.push(item);
      } else if (!isReply && rootByUser.has(item.userId)) {
        rootByUser.get(item.userId)!.replies.push(item);
      } else {
        const group: ThreadedReviewGroup = { root: item, replies: [] };
        groups.push(group);
        rootById.set(item.id, group);
        if (!rootByUser.has(item.userId)) {
          rootByUser.set(item.userId, group);
        }
      }
    }

    return groups;
  }, [reviews]);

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

        if (gesture.dy < -60 || endY < SHEET_HEIGHT * 0.3) {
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

  const uploadComparisonImage = async (image: PostImageSource) => {
    setUploadingImage(true);
    try {
      const uploadedUrl = await uploadPostImage(image);
      setComparisonImageUrl(uploadedUrl);
    } catch (err: any) {
      if (isAccountLockedError(err)) return;
      Alert.alert(
        "Tải ảnh chưa thành công",
        "Không thể tải ảnh lên lúc này. Vui lòng kiểm tra kết nối mạng và thử lại.",
        [
          { text: "Để sau", style: "cancel" },
          {
            text: "Thử lại",
            onPress: () => void uploadComparisonImage(image),
          },
        ],
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handlePickComparisonImage = async () => {
    if (!isExpanded) {
      animateTo(SNAP_FULL);
    }

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Thiếu quyền truy cập ảnh",
          "Vui lòng cấp quyền thư viện ảnh để chọn ảnh.",
        );
        return;
      }

      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      const asset = pickerResult.assets?.[0];
      if (pickerResult.canceled || !asset?.uri) return;

      const image: PostImageSource = {
        uri: asset.uri,
        fileName: asset.fileName,
        mimeType: asset.mimeType,
        fileSize: asset.fileSize,
      };
      validatePostImage(image);
      await uploadComparisonImage(image);
    } catch (error) {
      Alert.alert(
        "Ảnh chưa hợp lệ",
        error instanceof PostImageValidationError
          ? error.message
          : "Không thể chọn ảnh. Vui lòng kiểm tra quyền truy cập rồi thử lại.",
      );
    }
  };

  const handleSubmitReview = async () => {
    if (!place) return;

    const isReplying = Boolean(replyTarget);
    const trimmedComment = commentText.trim();

    if (!trimmedComment) {
      Alert.alert("Thiếu bình luận", "Vui lòng nhập nội dung bình luận.");
      return;
    }

    if (!comparisonImageUrl) {
      Alert.alert("Thiếu ảnh", "Vui lòng chọn ảnh cho đánh giá hoặc bình luận.");
      return;
    }

    if (
      !hasRatedAlready &&
      !isReplying &&
      (selectedStars < 1 || selectedStars > 5)
    ) {
      Alert.alert("Chọn số sao", "Vui lòng chọn từ 1 đến 5 sao.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await upsertPostReview(place.id, {
        rating: hasRatedAlready || isReplying ? null : selectedStars,
        comment: trimmedComment || null,
        imageUrl: comparisonImageUrl,
        parentId: replyTarget ? replyTarget.id : null,
      });

      if (created?.moderationStatus === "PENDING") {
        Alert.alert(
          "Đang chờ duyệt",
          "Đánh giá có ảnh của bạn sẽ hiển thị công khai sau khi quản trị viên duyệt. Bạn sẽ nhận được thông báo.",
        );
      }

      setCommentText("");
      setComparisonImageUrl(null);
      setReplyTarget(null);
      setOpenMenuReviewId(null);

      await loadReviews(place);
      onReviewChanged?.();
    } catch (err: any) {
      if (isAccountLockedError(err)) return;
      Alert.alert(
        "Không thể gửi",
        "Vui lòng kiểm tra kết nối và thử gửi lại.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (!place) return;
    setOpenMenuReviewId(null);
    setDeletingId(reviewId);
    try {
      await deletePostReview(place.id, reviewId);
      if (replyTarget?.id === reviewId) {
        setReplyTarget(null);
      }
      await loadReviews(place);
      onReviewChanged?.();
    } catch (err: any) {
      if (isAccountLockedError(err)) return;
      Alert.alert(
        "Lỗi xóa bình luận",
        "Không thể xóa bình luận lúc này. Vui lòng thử lại.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  const confirmDeleteReview = (reviewId: string) => {
    Alert.alert("Xóa bình luận", "Bạn có chắc muốn xóa bình luận này không?", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Xóa",
        style: "destructive",
        onPress: () => void handleDeleteReview(reviewId),
      },
    ]);
  };

  const handleToggleLike = async (review: PostReviewItem) => {
    if (!place || review.moderationStatus === "PENDING") return;
    if (likingReviewIdsRef.current.has(review.id)) return;

    likingReviewIdsRef.current.add(review.id);
    setLikingReviewIds((current) => new Set(current).add(review.id));
    try {
      const likeState = await togglePostReviewLike(place.id, review.id);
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

  const renderSingleReviewCard = (
    rev: PostReviewItem,
    isIndentedReply: boolean,
  ) => {
    const isMine = Boolean(resolvedUserId && rev.userId === resolvedUserId);
    const showRatingBadge =
      typeof rev.rating === "number" && rev.rating >= 1 && rev.rating <= 5;
    const isMenuOpen = openMenuReviewId === rev.id;
    const isPending = rev.moderationStatus === "PENDING";

    return (
      <View
        key={rev.id}
        style={[styles.reviewCard, isIndentedReply && styles.replyCardIndented]}
      >
        <View style={styles.reviewTop}>
          <Text style={styles.reviewerName}>
            {rev.authorName || "Người dùng"}
          </Text>

          <View style={styles.reviewRightRow}>
            {showRatingBadge ? (
              <View style={styles.reviewStarBox}>
                <Text style={styles.reviewStarText}>{rev.rating}</Text>
                <Ionicons name="star" size={13} color="#198762" />
              </View>
            ) : null}

            {isMine && (
              <View style={styles.menuAnchor}>
                <TouchableOpacity
                  style={styles.moreDotsBtn}
                  disabled={deletingId === rev.id}
                  onPress={() =>
                    setOpenMenuReviewId((prev) =>
                      prev === rev.id ? null : rev.id,
                    )
                  }
                >
                  {deletingId === rev.id ? (
                    <ActivityIndicator size="small" color="#DC2626" />
                  ) : (
                    <Ionicons
                      name="ellipsis-horizontal"
                      size={18}
                      color="#4B5563"
                    />
                  )}
                </TouchableOpacity>

                {isMenuOpen && (
                  <View style={styles.actionPopover}>
                    <TouchableOpacity
                      style={styles.popoverDeleteBtn}
                      onPress={() => confirmDeleteReview(rev.id)}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={15}
                        color="#DC2626"
                      />
                      <Text style={styles.popoverDeleteText}>
                        Xóa bình luận
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          </View>
        </View>

        {rev.comment ? (
          <Text style={styles.reviewBody}>{rev.comment}</Text>
        ) : null}

        {rev.imageUrl ? (
          <View style={styles.reviewImageWrap}>
            <Text style={styles.comparisonTag}>Ảnh</Text>
            <Image source={{ uri: rev.imageUrl }} style={styles.reviewImage} />
          </View>
        ) : null}

        {isPending ? (
          <View style={styles.pendingBadge}>
            <Ionicons name="time-outline" size={13} color="#B45309" />
            <Text style={styles.pendingBadgeText}>
              Đang chờ duyệt · chỉ mình bạn thấy
            </Text>
          </View>
        ) : (
          <View style={styles.reviewFooterRow}>
            <TouchableOpacity
              style={styles.likeActionBtn}
              activeOpacity={0.75}
              disabled={likingReviewIds.has(rev.id)}
              onPress={() => void handleToggleLike(rev)}
              accessibilityRole="button"
              accessibilityLabel={
                rev.likedByMe ? "Bỏ thích bình luận" : "Thích bình luận"
              }
            >
              <Ionicons
                name={rev.likedByMe ? "heart" : "heart-outline"}
                size={15}
                color={rev.likedByMe ? "#DC2626" : "#6B7280"}
              />
              <Text
                style={[
                  styles.likeActionText,
                  rev.likedByMe && styles.likeActionTextActive,
                ]}
              >
                Thích · {rev.likeCount ?? 0}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.replyActionBtn}
              activeOpacity={0.75}
              onPress={() => {
                if (!isExpanded) animateTo(SNAP_FULL);
                setReplyTarget(rev);
                setOpenMenuReviewId(null);
              }}
            >
              <Ionicons name="return-down-forward" size={14} color="#198762" />
              <Text style={styles.replyActionText}>Trả lời</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  if (!place) return null;

  return (
    <Animated.View
      style={[styles.sheetContainer, { transform: [{ translateY }] }]}
    >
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
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        {placePhotos.length > 0 && (
          <View
            style={styles.coverGallery}
            onLayout={(event) =>
              setCoverGalleryWidth(event.nativeEvent.layout.width)
            }
          >
            <ScrollView
              key={place.id}
              horizontal
              pagingEnabled
              nestedScrollEnabled
              scrollEnabled={placePhotos.length > 1}
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(event) => {
                if (coverGalleryWidth > 0) {
                  setActiveCoverImageIndex(
                    Math.round(
                      event.nativeEvent.contentOffset.x / coverGalleryWidth,
                    ),
                  );
                }
              }}
            >
              {placePhotos.map((imageUrl, index) => (
                <Image
                  key={`${imageUrl}-${index}`}
                  source={{ uri: imageUrl }}
                  style={[
                    styles.coverImage,
                    { width: coverGalleryWidth || "100%" },
                  ]}
                />
              ))}
            </ScrollView>
            {placePhotos.length > 1 && (
              <View style={styles.coverPhotoCount}>
                <Text style={styles.coverPhotoCountText}>
                  {activeCoverImageIndex + 1} / {placePhotos.length}
                </Text>
              </View>
            )}
          </View>
        )}

        <Text style={styles.placeName}>{place.name}</Text>

        <View style={styles.ratingRow}>
          <Ionicons name="star" size={16} color="#198762" />
          <Text style={styles.ratingScore}>{displayRating.toFixed(1)} / 5</Text>
          <Text style={styles.reviewCount}>{displayCount} đánh giá</Text>
        </View>

        <Text style={styles.addressText}>Địa chỉ: {place.address}</Text>
        {!!place.category && (
          <Text style={styles.detailsText}>Danh mục: {place.category}</Text>
        )}
        {!!place.caption && (
          <Text style={styles.detailsText}>{place.caption}</Text>
        )}
        {typeof place.price === "number" && place.price > 0 && (
          <Text style={styles.detailsText}>
            Giá tham khảo: {place.price.toLocaleString("vi-VN")}đ
          </Text>
        )}

        <TouchableOpacity
          style={styles.directionsBtn}
          activeOpacity={0.8}
          onPress={() => openDirections(place)}
        >
          <Ionicons name="navigate" size={18} color="#FFFFFF" />
          <Text style={styles.directionsText}>Chỉ đường</Text>
        </TouchableOpacity>

        {!isExpanded && (
          <TouchableOpacity
            style={styles.pullUpHint}
            activeOpacity={0.8}
            onPress={() => animateTo(SNAP_FULL)}
          >
            <Text style={styles.pullUpText}>
              Kéo lên để xem bình luận, ảnh và đánh giá
            </Text>
          </TouchableOpacity>
        )}

        <View style={styles.divider} />

        <Text style={styles.sectionTitle}>
          {replyTarget
            ? "Trả lời bình luận"
            : hasRatedAlready
              ? "Bình luận nối tiếp"
              : "Đánh giá của bạn"}
        </Text>
        <Text style={styles.sectionSub}>
          {replyTarget
            ? `Đang trả lời ${replyTarget.authorName || "Người dùng"}`
            : hasRatedAlready
              ? `Bạn đã đánh giá ${myExistingRatingItem?.rating} sao cho món này.`
              : "Chọn số sao, nhập bình luận và thêm ảnh để gửi đánh giá."}
        </Text>

        <View style={styles.formCard}>
          {replyTarget && (
            <View style={styles.replyingBanner}>
              <Text style={styles.replyingText} numberOfLines={1}>
                Đang trả lời {replyTarget.authorName || "Người dùng"}:{" "}
                {replyTarget.comment || "Ảnh"}
              </Text>
              <TouchableOpacity onPress={() => setReplyTarget(null)}>
                <Ionicons name="close-circle" size={18} color="#198762" />
              </TouchableOpacity>
            </View>
          )}

          {!hasRatedAlready && !replyTarget && (
            <View style={styles.starPickerRow}>
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= selectedStars;
                return (
                  <TouchableOpacity
                    key={star}
                    style={styles.starBtn}
                    activeOpacity={0.75}
                    onPress={() => {
                      if (!isExpanded) animateTo(SNAP_FULL);
                      setSelectedStars(star);
                    }}
                  >
                    <Ionicons
                      name={active ? "star" : "star-outline"}
                      size={26}
                      color={active ? "#F59E0B" : "#9CA3AF"}
                    />
                  </TouchableOpacity>
                );
              })}
              <Text style={styles.selectedStarLabel}>
                {selectedStars ? `${selectedStars} / 5 sao` : "Chọn số sao"}
              </Text>
            </View>
          )}

          <TextInput
            style={styles.commentInput}
            placeholder={
              replyTarget
                ? `Trả lời ${replyTarget.authorName || "bình luận này"}...`
                : hasRatedAlready
                  ? "Viết thêm bình luận nối tiếp..."
                  : "Nhập bình luận về hương vị, giá cả, trải nghiệm..."
            }
            placeholderTextColor="#9CA3AF"
            multiline
            value={commentText}
            onFocus={() => {
              if (!isExpanded) animateTo(SNAP_FULL);
            }}
            onChangeText={setCommentText}
          />

          {comparisonImageUrl ? (
            <View style={styles.previewBox}>
              <Image
                source={{ uri: comparisonImageUrl }}
                style={styles.comparisonPreview}
              />
              <TouchableOpacity
                style={styles.removeImgBtn}
                onPress={() => setComparisonImageUrl(null)}
              >
                <Ionicons name="trash-outline" size={16} color="#DC2626" />
                <Text style={styles.removeImgText}>Gỡ ảnh</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          <View style={styles.formActions}>
            <TouchableOpacity
              style={styles.attachBtn}
              activeOpacity={0.8}
              disabled={uploadingImage || submitting}
              onPress={handlePickComparisonImage}
            >
              {uploadingImage ? (
                <ActivityIndicator size="small" color="#198762" />
              ) : (
                <Ionicons name="image-outline" size={18} color="#198762" />
              )}
              <Text style={styles.attachBtnText}>
                {uploadingImage ? "Đang tải ảnh..." : "Chọn ảnh"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.submitBtn,
                (submitting || uploadingImage) && styles.disabledBtn,
              ]}
              activeOpacity={0.8}
              disabled={submitting || uploadingImage}
              onPress={handleSubmitReview}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>
                  {replyTarget
                    ? "Gửi trả lời"
                    : hasRatedAlready
                      ? "Gửi bình luận"
                      : "Gửi đánh giá"}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.divider} />

        <Text style={styles.sectionTitle}>Đánh giá và bình luận</Text>
        <Text style={styles.sectionSub}>
          {loadingReviews
            ? "Đang tải bình luận..."
            : `${displayCount} lượt đánh giá sao • ${reviews.length} bình luận`}
        </Text>

        {!loadingReviews && threadedGroups.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ ảnh!
            </Text>
          </View>
        ) : (
          threadedGroups.map((group) => (
            <View key={group.root.id} style={styles.threadContainer}>
              {renderSingleReviewCard(group.root, false)}
              {group.replies.map((reply) =>
                renderSingleReviewCard(reply, true),
              )}
            </View>
          ))
        )}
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
    height: SHEET_HEIGHT,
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
    paddingBottom: 24,
  },
  coverImage: {
    height: 165,
    borderRadius: 16,
    backgroundColor: "#EEE",
  },
  coverGallery: {
    width: "100%",
    height: 165,
    marginBottom: 16,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#EEE",
  },
  coverPhotoCount: {
    position: "absolute",
    right: 10,
    bottom: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.65)",
  },
  coverPhotoCountText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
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
    marginBottom: 10,
  },
  detailsText: {
    fontSize: 14,
    color: "#374151",
    marginBottom: 8,
  },
  pendingBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    marginTop: 8,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: "#FEF3C7",
  },
  pendingBadgeText: {
    color: "#B45309",
    fontSize: 12,
    fontWeight: "600",
  },
  directionsBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
    gap: 6,
    backgroundColor: "#198762",
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 20,
    marginBottom: 12,
  },
  directionsText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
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
    marginBottom: 12,
  },
  formCard: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 16,
    padding: 14,
  },
  replyingBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#E6F4EF",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
    gap: 8,
  },
  replyingText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: "#198762",
  },
  starPickerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  starBtn: {
    marginRight: 4,
  },
  selectedStarLabel: {
    marginLeft: "auto",
    fontSize: 13,
    fontWeight: "700",
    color: "#198762",
  },
  commentInput: {
    minHeight: 72,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 10,
    fontSize: 13,
    color: "#1A1A1A",
    textAlignVertical: "top",
    marginBottom: 10,
  },
  previewBox: {
    marginBottom: 10,
  },
  comparisonPreview: {
    width: "100%",
    height: 140,
    borderRadius: 12,
    backgroundColor: "#EEE",
  },
  removeImgBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-end",
    marginTop: 6,
  },
  removeImgText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#DC2626",
  },
  formActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  attachBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#E6F4EF",
    paddingVertical: 11,
    borderRadius: 12,
  },
  attachBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#198762",
  },
  submitBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#198762",
    paddingVertical: 11,
    borderRadius: 12,
  },
  submitBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  disabledBtn: {
    opacity: 0.6,
  },
  emptyBox: {
    backgroundColor: "#F4F6F5",
    borderRadius: 14,
    padding: 16,
  },
  emptyText: {
    fontSize: 13,
    color: "#666",
    textAlign: "center",
  },
  threadContainer: {
    marginBottom: 10,
  },
  reviewCard: {
    backgroundColor: "#F4F6F5",
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
  },
  replyCardIndented: {
    marginLeft: 18,
    backgroundColor: "#EEF3F1",
    borderLeftWidth: 3,
    borderLeftColor: "#198762",
    padding: 12,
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
  reviewRightRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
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
  menuAnchor: {
    position: "relative",
  },
  moreDotsBtn: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  actionPopover: {
    position: "absolute",
    top: 24,
    right: 0,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 6,
    zIndex: 30,
    minWidth: 126,
  },
  popoverDeleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
  },
  popoverDeleteText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#DC2626",
  },
  reviewBody: {
    fontSize: 13,
    color: "#444",
    lineHeight: 19,
  },
  reviewImageWrap: {
    marginTop: 10,
  },
  comparisonTag: {
    fontSize: 11,
    fontWeight: "700",
    color: "#198762",
    marginBottom: 5,
  },
  reviewImage: {
    width: "100%",
    height: 150,
    borderRadius: 12,
    backgroundColor: "#E5E7EB",
  },
  reviewFooterRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
    gap: 18,
    marginTop: 8,
  },
  likeActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 2,
  },
  likeActionText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6B7280",
  },
  likeActionTextActive: {
    color: "#DC2626",
  },
  replyActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 2,
    paddingRight: 8,
  },
  replyActionText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#198762",
  },
});
