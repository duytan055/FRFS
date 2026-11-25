import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { getAddressFromCoords } from "../src/services/mapServices";

const CATEGORIES = ["Món khô", "Món nước", "Hải sản", "Ăn vặt"];

export default function UploadPostModal() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Món khô");
  const [review, setReview] = useState("");
  const [address, setAddress] = useState("");
  const [price, setPrice] = useState("");
  const [rating, setRating] = useState(5);
  const [locating, setLocating] = useState(false);

  const handleUseCurrentLocation = async () => {
    try {
      setLocating(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Thông báo", "Chưa cấp quyền vị trí.");
        return;
      }
      const pos = await Location.getLastKnownPositionAsync({});
      const lat = pos?.coords.latitude ?? 13.7765;
      const lng = pos?.coords.longitude ?? 109.2236;
      const addr = await getAddressFromCoords(lat, lng);
      setAddress(addr);
    } finally {
      setLocating(false);
    }
  };

  const handleSubmit = () => {
    if (!name.trim()) {
      Alert.alert("Thiếu thông tin", "Vui lòng nhập tên món hoặc quán ăn.");
      return;
    }
    Alert.alert("Thành công", `Đã đăng bài review "${name}"!`);
    router.back();
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={26} color="#1A1A1A" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Đăng tải món, quán ăn</Text>
          <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit}>
            <Text style={styles.submitText}>Đăng tải</Text>
          </TouchableOpacity>
        </View>

        {/* Icon upload tròn ở giữa */}
        <View style={styles.uploadBadge}>
          <Ionicons name="share-outline" size={32} color="#198762" />
        </View>

        <Text style={styles.label}>Nhập tên món, quán ăn</Text>
        <TextInput
          style={styles.input}
          placeholder="Nhập tên...."
          placeholderTextColor="#999"
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.label}>Phân loại</Text>
        <View style={styles.catRow}>
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <TouchableOpacity
                key={cat}
                onPress={() => setCategory(cat)}
                style={[styles.catPill, active && styles.catPillActive]}
              >
                <Text style={[styles.catText, active && styles.catTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.label}>Nhập mô tả/đánh giá</Text>
        <TextInput
          style={styles.input}
          placeholder="Nhập mô tả/đánh giá...."
          placeholderTextColor="#999"
          value={review}
          onChangeText={setReview}
        />

        <Text style={styles.label}>Nhập địa chỉ</Text>
        <View style={styles.addressRow}>
          <TextInput
            style={[styles.input, { flex: 1, marginBottom: 0 }]}
            placeholder={locating ? "Đang lấy vị trí..." : "Nhập địa chỉ...."}
            placeholderTextColor="#999"
            value={address}
            onChangeText={setAddress}
          />
          <Text style={styles.orText}>hoặc</Text>
          <TouchableOpacity
            onPress={handleUseCurrentLocation}
            style={styles.pinBtn}
          >
            <Ionicons name="location-outline" size={28} color="#1A1A1A" />
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Giá tham khảo</Text>
        <TextInput
          style={styles.input}
          placeholder="Nhập giá..."
          placeholderTextColor="#999"
          keyboardType="numeric"
          value={price}
          onChangeText={setPrice}
        />

        {/* Khu vực tải ảnh */}
        <View style={styles.photoHeader}>
          <Text style={styles.photoLabel}>Tải ảnh lên</Text>
          <TouchableOpacity style={styles.photoIcon}>
            <Ionicons name="image-outline" size={22} color="#1A1A1A" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.photoDropzone} activeOpacity={0.8}>
          <Ionicons name="camera-outline" size={34} color="#888" />
          <Text style={{ color: "#777", marginTop: 6, fontSize: 13 }}>
            Chạm để chọn ảnh món ăn
          </Text>
        </TouchableOpacity>

        {/* Đánh giá sao */}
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
  },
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
    marginBottom: 10,
  },
  catRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  catPill: {
    backgroundColor: "#E6F4EF",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  catPillActive: { backgroundColor: "#198762" },
  catText: { fontSize: 12, fontWeight: "600", color: "#333" },
  catTextActive: { color: "#FFFFFF" },
  addressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  orText: { fontSize: 13, fontWeight: "700", color: "#1A1A1A" },
  pinBtn: { padding: 4 },
  photoHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 8,
    marginBottom: 10,
  },
  photoLabel: { fontSize: 15, fontWeight: "700", color: "#1A1A1A" },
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
    marginBottom: 18,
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
