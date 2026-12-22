import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Image,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import { getAddressFromCoords } from "../src/services/mapServices";
import {
  uploadPostImage,
  deleteUploadedPostImage,
  createFoodPost,
  PostImageSource,
  PostImageValidationError,
  validatePostImage,
} from "../src/services/foodApi";
import { isAccountLockedError } from "../src/services/api";
import { consumePickedLocationDraft } from "../src/services/locationDraft";

const CATEGORIES = [
  "Món khô",
  "Món nước",
  "Hải sản",
  "Ăn vặt",
  "Đặc sản",
  "Đồ uống",
] as const;

type PriceValidationResult =
  | { ok: true; value: number | undefined }
  | { ok: false; message: string };

function validatePriceInput(rawPrice: string): PriceValidationResult {
  const trimmed = rawPrice.trim();
  if (!trimmed) {
    return { ok: true, value: undefined };
  }

  if (!/^\d+$/.test(trimmed)) {
    return {
      ok: false,
      message:
        "Giá tham khảo chỉ được nhập số nguyên dương (VD: 30000). Vui lòng nhập lại.",
    };
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return {
      ok: false,
      message: "Giá tham khảo phải lớn hơn 0 (VD: 25000). Vui lòng nhập lại.",
    };
  }

  return { ok: true, value: parsed };
}

export default function UploadPostModal() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>("Món khô");
  const [review, setReview] = useState("");
  const [address, setAddress] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 13.7765,
    lng: 109.2236,
  });
  const [price, setPrice] = useState("");
  const [rating, setRating] = useState(0);
  const [images, setImages] = useState<PostImageSource[]>([]);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const picked = consumePickedLocationDraft();
      if (picked) {
        setAddress(picked.address);
        setCoords({ lat: picked.latitude, lng: picked.longitude });
      }
    }, []),
  );

  const handleGoToPinLocation = () => {
    router.push({
      pathname: "/pick-location",
      params: {
        address: address.trim(),
        lat: String(coords.lat),
        lng: String(coords.lng),
      },
    });
  };

  const handleUseCurrentLocation = async () => {
    try {
      setLocating(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Thông báo", "Chưa cấp quyền vị trí.");
        return;
      }

      const pos =
        (await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        })) ?? (await Location.getLastKnownPositionAsync({}));

      const lat = pos?.coords.latitude ?? 13.7765;
      const lng = pos?.coords.longitude ?? 109.2236;
      setCoords({ lat, lng });

      const addr = await getAddressFromCoords(lat, lng);
      setAddress(addr || `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    } catch {
      Alert.alert("Lỗi", "Không lấy được vị trí hiện tại.");
    } finally {
      setLocating(false);
    }
  };

  const handlePickImage = async () => {
    const remainingSlots = 5 - images.length;
    if (remainingSlots <= 0) {
      Alert.alert("Đã đủ ảnh", "Mỗi bài đăng có thể có tối đa 5 ảnh.");
      return;
    }

    try {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Thông báo", "Chưa cấp quyền truy cập thư viện ảnh.");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: remainingSlots,
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.length) {
        const selectedImages = result.assets.map((asset) => {
          const image = {
            uri: asset.uri,
            fileName: asset.fileName,
            mimeType: asset.mimeType,
            fileSize: asset.fileSize,
          };
          validatePostImage(image);
          return image;
        });
        setImages((current) =>
          [...current, ...selectedImages].slice(0, 5),
        );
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
    if (!name.trim()) {
      Alert.alert(
        "Thiếu thông tin",
        "Vui lòng nhập tên món hoặc quán ăn trước khi đăng tải.",
      );
      return;
    }

    const priceResult = validatePriceInput(price);
    if (!priceResult.ok) {
      Alert.alert("Giá tham khảo chưa hợp lệ", priceResult.message);
      return;
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      Alert.alert(
        "Đánh giá sao chưa hợp lệ",
        "Vui lòng chọn số sao từ 1 đến 5.",
      );
      return;
    }

    if (images.length === 0) {
      Alert.alert("Thiếu ảnh", "Vui lòng chọn ảnh món ăn trước khi đăng tải.");
      return;
    }

    try {
      setSubmitting(true);

      const imageUrls: string[] = [];
      try {
        for (const image of images) {
          imageUrls.push(await uploadPostImage(image));
        }
      } catch (error: any) {
        if (isAccountLockedError(error)) return;
        const cleanupFailures: unknown[] = [];
        for (const imageUrl of imageUrls) {
          try {
            await deleteUploadedPostImage(imageUrl);
          } catch (cleanupError) {
            cleanupFailures.push(cleanupError);
          }
        }
        if (cleanupFailures.length > 0) {
          console.error(
            "Không thể xóa một số ảnh đã tải lên trước khi xảy ra lỗi.",
            cleanupFailures,
          );
        }
        Alert.alert(
          "Tải ảnh chưa thành công",
          cleanupFailures.length > 0
            ? "Không thể tải ảnh lên lúc này. Một số ảnh tải dở có thể chưa được xóa. Vui lòng kiểm tra kết nối mạng và thử lại."
            : "Không thể tải ảnh lên lúc này. Vui lòng kiểm tra kết nối mạng và thử lại.",
          [
            { text: "Để sau", style: "cancel" },
            { text: "Thử lại", onPress: () => void handleSubmit() },
          ],
        );
        return;
      }

      await createFoodPost({
        name: name.trim(),
        category,
        caption: review.trim(),
        imageUrl: imageUrls[0],
        imageUrls,
        latitude: coords.lat,
        longitude: coords.lng,
        address:
          address.trim() ||
          `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`,
        ...(priceResult.value !== undefined
          ? { price: priceResult.value }
          : {}),
        rating,
      });

      Alert.alert(
        "Đã gửi bài đăng",
        `Bài "${name.trim()}" đang chờ quản trị viên duyệt ảnh. Bài sẽ hiện trên bản đồ sau khi được duyệt, bạn sẽ nhận được thông báo.`,
      );
      router.back();
    } catch (error: any) {
      if (isAccountLockedError(error)) return;
      Alert.alert(
        "Đăng tải chưa thành công",
        "Không thể đăng bài lúc này. Vui lòng kiểm tra kết nối và thử lại.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} disabled={submitting}>
            <Ionicons name="chevron-back" size={26} color="#1A1A1A" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Đăng tải món, quán ăn</Text>
          <TouchableOpacity
            style={[styles.submitBtn, submitting && styles.disabledBtn]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.submitText}>Đăng tải</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.uploadBadge}>
          <Ionicons name="share-outline" size={32} color="#198762" />
        </View>

        <Text style={styles.label}>Nhập tên món, quán ăn</Text>
        <TextInput
          style={styles.input}
          placeholder="VD: Bún chả cá Quy Nhơn"
          placeholderTextColor="#999"
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.label}>Phân loại</Text>
        <ScrollView
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catScrollContent}
          style={styles.catScroll}
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <TouchableOpacity
                key={cat}
                activeOpacity={0.82}
                onPress={() => setCategory(cat)}
                style={[styles.catPill, active && styles.catPillActive]}
              >
                <Text style={[styles.catText, active && styles.catTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={styles.label}>Nhập mô tả/đánh giá</Text>
        <TextInput
          style={styles.input}
          placeholder="VD: Nước dùng đậm đà, chả cá dai ngon..."
          placeholderTextColor="#999"
          value={review}
          onChangeText={setReview}
        />

        <Text style={styles.label}>Nhập địa chỉ cụ thể</Text>
        <View style={styles.addressRow}>
          <TextInput
            style={[styles.input, { flex: 1, marginBottom: 0 }]}
            placeholder={
              locating ? "Đang lấy vị trí..." : "VD: 113 Nguyễn Huệ, Quy Nhơn"
            }
            placeholderTextColor="#999"
            value={address}
            onChangeText={setAddress}
          />
          <TouchableOpacity
            onPress={handleGoToPinLocation}
            style={styles.pinActionBtn}
            disabled={submitting}
          >
            <Text style={styles.pinActionText}>Ghim vị trí</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleUseCurrentLocation}
            style={styles.gpsBtn}
            disabled={locating || submitting}
          >
            <Ionicons name="location-outline" size={22} color="#1A1A1A" />
          </TouchableOpacity>
        </View>
        <Text style={styles.hintText}>
          Sau khi nhập địa chỉ, bấm &quot;Ghim vị trí&quot; để tìm trên bản đồ
          và đặt ghim chính xác.
        </Text>

        <Text style={styles.label}>Giá tham khảo</Text>
        <TextInput
          style={styles.input}
          placeholder="VD: 30000"
          placeholderTextColor="#999"
          keyboardType="number-pad"
          value={price}
          onChangeText={setPrice}
        />
        <Text style={styles.hintText}>
          Nhập số nguyên VNĐ như 30000 (30.000đ), có thể để trống.
        </Text>

        <View style={styles.photoHeader}>
          <Text style={styles.photoLabel}>Tải ảnh lên</Text>
          <TouchableOpacity
            style={styles.photoIcon}
            onPress={handlePickImage}
            disabled={submitting || images.length >= 5}
          >
            <Ionicons name="image-outline" size={22} color="#1A1A1A" />
          </TouchableOpacity>
        </View>
        <Text style={styles.photoHint}>
          Chọn tối đa 5 ảnh ({images.length}/5)
        </Text>

        {images.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.photoPreviewList}
          >
            {images.map((image, index) => (
              <View key={`${image.uri}-${index}`} style={styles.photoPreview}>
                <Image source={{ uri: image.uri }} style={styles.previewImage} />
                <TouchableOpacity
                  accessibilityLabel="Xóa ảnh đã chọn"
                  style={styles.removePhotoBtn}
                  onPress={() =>
                    setImages((current) =>
                      current.filter((_, itemIndex) => itemIndex !== index),
                    )
                  }
                  disabled={submitting}
                >
                  <Ionicons name="close" size={16} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            ))}
            {images.length < 5 && (
              <TouchableOpacity
                style={styles.addPhotoBtn}
                activeOpacity={0.8}
                onPress={handlePickImage}
                disabled={submitting}
              >
                <Ionicons name="add" size={30} color="#198762" />
              </TouchableOpacity>
            )}
          </ScrollView>
        ) : (
          <TouchableOpacity
            style={styles.photoDropzone}
            activeOpacity={0.8}
            onPress={handlePickImage}
          >
              <Ionicons name="camera-outline" size={34} color="#888" />
              <Text style={{ color: "#777", marginTop: 6, fontSize: 13 }}>
                Chạm để chọn tối đa 5 ảnh
              </Text>
          </TouchableOpacity>
        )}

        <Text style={styles.ratingLabel}>Đánh giá sao (1 - 5 sao)</Text>
        <View style={styles.starBar}>
          {[1, 2, 3, 4, 5].map((star) => (
            <TouchableOpacity key={star} onPress={() => setRating(star)}>
              <Ionicons
                name={star <= rating ? "star" : "star-outline"}
                size={26}
                color={star <= rating ? "#F5A623" : "#1A1A1A"}
              />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  scroll: { padding: 20, paddingBottom: 40 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: { fontSize: 17, fontWeight: "800", color: "#1A1A1A" },
  submitBtn: {
    backgroundColor: "#1E1E1E",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    minWidth: 74,
    alignItems: "center",
  },
  disabledBtn: { opacity: 0.6 },
  submitText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
  uploadBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#E6F4EF",
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginVertical: 14,
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1A1A1A",
    marginBottom: 8,
    marginTop: 6,
  },
  input: {
    backgroundColor: "#EFEFEF",
    borderRadius: 20,
    paddingHorizontal: 16,
    height: 44,
    fontSize: 14,
    color: "#1A1A1A",
    marginBottom: 6,
  },
  hintText: {
    fontSize: 12,
    color: "#666666",
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  catScroll: {
    marginBottom: 10,
  },
  catScrollContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingRight: 16,
  },
  catPill: {
    backgroundColor: "#E6F4EF",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
  },
  catPillActive: { backgroundColor: "#198762" },
  catText: { fontSize: 12, fontWeight: "600", color: "#333" },
  catTextActive: { color: "#FFFFFF", fontWeight: "700" },
  addressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  pinActionBtn: {
    backgroundColor: "#198762",
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  pinActionText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  gpsBtn: {
    width: 40,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#F2F4F3",
    justifyContent: "center",
    alignItems: "center",
  },
  photoHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 8,
    marginBottom: 10,
  },
  photoLabel: { fontSize: 15, fontWeight: "700", color: "#1A1A1A" },
  photoHint: {
    color: "#777",
    fontSize: 12,
    textAlign: "center",
    marginTop: -6,
    marginBottom: 8,
  },
  photoIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#E6F4EF",
    justifyContent: "center",
    alignItems: "center",
  },
  photoDropzone: {
    height: 130,
    backgroundColor: "#DCDCDC",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
    overflow: "hidden",
  },
  previewImage: {
    width: 96,
    height: 96,
    borderRadius: 10,
  },
  photoPreviewList: { gap: 10, paddingVertical: 2, marginBottom: 14 },
  photoPreview: { position: "relative" },
  removePhotoBtn: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.65)",
    alignItems: "center",
    justifyContent: "center",
  },
  addPhotoBtn: {
    width: 96,
    height: 96,
    borderRadius: 10,
    backgroundColor: "#E6F4EF",
    justifyContent: "center",
    alignItems: "center",
  },
  ratingLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1A1A1A",
    textAlign: "center",
    marginBottom: 8,
  },
  starBar: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 14,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 24,
    paddingVertical: 10,
    marginHorizontal: 30,
  },
});
