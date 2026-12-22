import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Animated,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Alert,
  Platform,
  Modal,
} from "react-native";
import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { authApi } from "../../src/services/auth.service";
import { isAccountLockedError } from "../../src/services/api";

const CATEGORY_OPTIONS = [
  { id: "mon-nuoc", label: "Món nước" },
  { id: "hai-san", label: "Hải sản" },
  { id: "an-vat", label: "Ăn vặt" },
  { id: "ca-phe-tra", label: "Cà phê & Trà" },
  { id: "com-do-man", label: "Cơm & Đồ mặn" },
  { id: "do-nuong", label: "Đồ nướng" },
];

const TASTE_OPTIONS = [
  { id: "dam-da", label: "Đậm đà" },
  { id: "cay", label: "Cay" },
  { id: "thanh-dam", label: "Thanh đạm" },
  { id: "chua-ngot", label: "Chua ngọt" },
  { id: "beo-ngay", label: "Béo ngậy" },
  { id: "it-cay", label: "Ít cay" },
];

function MamMascot({ size = 104 }: { size?: number }) {
  const scale = size / 104;
  return (
    <View
      style={[
        styles.mamCircle,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      <View style={[styles.mamBody, { transform: [{ scale }] }]}>
        <View style={styles.mamSprout} />
        <View
          style={[
            styles.mamArm,
            { left: -12, transform: [{ rotate: "-25deg" }] },
          ]}
        />
        <View
          style={[
            styles.mamArm,
            { right: -12, transform: [{ rotate: "25deg" }] },
          ]}
        />
        <View style={styles.mamFace}>
          <View style={styles.mamEye} />
          <View style={styles.mamMouth} />
          <View style={styles.mamEye} />
        </View>
        <View style={[styles.mamCheek, { left: 12 }]} />
        <View style={[styles.mamCheek, { right: 12 }]} />
      </View>
    </View>
  );
}

const parseDobToIso = (dobText: string): string | undefined => {
  const parts = dobText.trim().split("/");
  if (parts.length !== 3) return undefined;
  const [dd, mm, yy] = parts;
  if (
    dd.length !== 2 ||
    mm.length !== 2 ||
    (yy.length !== 2 && yy.length !== 4)
  ) {
    return undefined;
  }

  const day = Number(dd);
  const month = Number(mm);
  const fullYearStr =
    yy.length === 4 ? yy : Number(yy) > 30 ? `19${yy}` : `20${yy}`;
  const year = Number(fullYearStr);

  if (
    !Number.isInteger(day) ||
    !Number.isInteger(month) ||
    !Number.isInteger(year)
  ) {
    return undefined;
  }
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    year < 1900 ||
    year > 2100
  ) {
    return undefined;
  }

  const checkDate = new Date(year, month - 1, day);
  if (
    checkDate.getFullYear() !== year ||
    checkDate.getMonth() !== month - 1 ||
    checkDate.getDate() !== day
  ) {
    return undefined;
  }

  return `${fullYearStr}-${mm}-${dd}`;
};

const pad2 = (n: number) => String(n).padStart(2, "0");
const formatDob = (d: Date) =>
  `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
const MIN_DOB = new Date(1900, 0, 1);

// Ngày đang nhập (nếu hợp lệ) để mở lịch đúng ngày đó, không thì mặc định 01/01/2000
const dobToDate = (dobText: string): Date => {
  const iso = parseDobToIso(dobText);
  if (!iso) return new Date(2000, 0, 1);
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const mapGenderToDb = (g: "Nam" | "Nữ" | null): string | undefined => {
  if (g === "Nam") return "male";
  if (g === "Nữ") return "female";
  return undefined;
};

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [step, setStep] = useState<"intro" | "form">("intro");
  const animProgress = useRef(new Animated.Value(0)).current;

  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState<"Nam" | "Nữ" | null>(null);
  const [address, setAddress] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([
    "mon-nuoc",
  ]);
  const [selectedTastes, setSelectedTastes] = useState<string[]>(["dam-da"]);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    authApi
      .getStoredUser()
      .then((savedUser) => {
        if (savedUser?.fullName) {
          setFullName(savedUser.fullName);
        }
      })
      .catch(() => {});
  }, []);

  const toggleChip = (
    id: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>,
  ) => {
    setter((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleStartForm = () => {
    if (step === "form") return;
    setStep("form");
    Animated.spring(animProgress, {
      toValue: 1,
      useNativeDriver: false,
      bounciness: 5,
      speed: 12,
    }).start();
  };

  const [iosPickerOpen, setIosPickerOpen] = useState(false);

  const openDobPicker = () => {
    if (submitting) return;
    const onChange = (event: DateTimePickerEvent, date?: Date) => {
      if (event.type === "set" && date) setDob(formatDob(date));
    };
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: dobToDate(dob),
        mode: "date",
        maximumDate: new Date(),
        minimumDate: MIN_DOB,
        onChange,
      });
    } else {
      setIosPickerOpen(true);
    }
  };

  // Nhập tay: tự chèn dấu "/" → DD/MM/YYYY
  const handleDobChange = (text: string) => {
    const digits = text.replace(/\D/g, "").slice(0, 8);
    if (digits.length <= 2) setDob(digits);
    else if (digits.length <= 4)
      setDob(`${digits.slice(0, 2)}/${digits.slice(2)}`);
    else
      setDob(`${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`);
  };

  const handleGetCurrentAddress = async () => {
    if (locating || submitting) return;
    try {
      setLocating(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Quyền truy cập vị trí",
          "Vui lòng cấp quyền vị trí để tự động lấy địa chỉ hiện tại, hoặc nhập địa chỉ thủ công.",
        );
        return;
      }

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const reverse = await Location.reverseGeocodeAsync({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });

      if (reverse && reverse.length > 0) {
        const place = reverse[0];
        const parts = [
          place.streetNumber,
          place.street,
          place.name,
          place.district || place.subregion,
          place.city || place.region,
        ]
          .filter((item): item is string => Boolean(item && item.trim()))
          .map((item) => item.trim());

        const uniqueParts = parts.filter(
          (item, index) => parts.indexOf(item) === index,
        );

        if (uniqueParts.length > 0) {
          setAddress(uniqueParts.join(", "));
          return;
        }
      }

      Alert.alert(
        "Thông báo",
        "Không tìm thấy tên địa chỉ cụ thể từ vị trí hiện tại. Vui lòng nhập địa chỉ.",
      );
    } catch (error: any) {
      Alert.alert(
        "Lỗi lấy vị trí",
        error?.message || "Không thể lấy vị trí hiện tại lúc này.",
      );
    } finally {
      setLocating(false);
    }
  };

  const handleContinue = async () => {
    if (!fullName.trim()) {
      Alert.alert("Thông báo", "Vui lòng nhập họ và tên của bạn.");
      return;
    }

    const isoDob = dob ? parseDobToIso(dob) : undefined;
    if (dob && !isoDob) {
      Alert.alert(
        "Thông báo",
        "Ngày sinh không hợp lệ hoặc chưa đúng định dạng DD/MM/YYYY.",
      );
      return;
    }

    const resolvedAddress = address.trim() || "Quy Nhơn";
    const dbGender = mapGenderToDb(gender);

    try {
      setSubmitting(true);

      await authApi.updateProfile({
        fullName: fullName.trim(),
        ...(dbGender ? { gender: dbGender } : {}),
        ...(isoDob ? { dob: isoDob } : {}),
        address: resolvedAddress,
      });

      await authApi.completeOnboarding({
        favoriteCategories:
          selectedCategories.length > 0 ? selectedCategories : ["mon-nuoc"],
        tastePreferences:
          selectedTastes.length > 0 ? selectedTastes : ["dam-da"],
        preferredDistrict: resolvedAddress,
      });

      await authApi.getProfile();
      router.replace("/(tabs)");
    } catch (error: any) {
      if (isAccountLockedError(error)) return;
      const message =
        error?.response?.data?.message ||
        "Không thể lưu thông tin, vui lòng thử lại.";
      Alert.alert("Lỗi", message);
    } finally {
      setSubmitting(false);
    }
  };

  const mascotTranslateY = animProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [230, 0],
  });
  const mascotScale = animProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.78],
  });
  const introOpacity = animProgress.interpolate({
    inputRange: [0, 0.4],
    outputRange: [1, 0],
  });
  const formOpacity = animProgress.interpolate({
    inputRange: [0.3, 1],
    outputRange: [0, 1],
  });
  const formTranslateY = animProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [50, 0],
  });

  return (
    <Pressable
      style={[styles.container, { paddingTop: insets.top + 12 }]}
      onPress={step === "intro" ? handleStartForm : undefined}
    >
      {step === "intro" && (
        <Animated.View style={[styles.speechBubble, { opacity: introOpacity }]}>
          <Text style={styles.speechText}>
            Xin chào, tớ là Mầm, trợ lí hỗ trợ bạn. Cho phép mình được làm quen
            với bạn trước khi bắt đầu nhé ?
          </Text>
          <Text style={styles.tapHint}>Nhấp để tiếp tục</Text>
        </Animated.View>
      )}

      <Animated.View
        style={[
          styles.mascotWrapper,
          {
            transform: [
              { translateY: mascotTranslateY },
              { scale: mascotScale },
            ],
          },
        ]}
      >
        <MamMascot size={104} />
      </Animated.View>

      {step === "form" && (
        <Animated.View
          style={[
            styles.formContainer,
            {
              opacity: formOpacity,
              transform: [{ translateY: formTranslateY }],
            },
          ]}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.formScroll}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.label}>Họ và Tên</Text>
            <TextInput
              style={styles.pillInput}
              placeholder="Nhập tên"
              placeholderTextColor="#999"
              value={fullName}
              onChangeText={setFullName}
              editable={!submitting}
            />

            <View style={styles.twoColRow}>
              <View style={{ flex: 1.15 }}>
                <Text style={styles.label}>Ngày sinh</Text>
                <View style={styles.dateBox}>
                  <TextInput
                    style={styles.dateInput}
                    placeholder="DD/MM/YYYY"
                    placeholderTextColor="#999"
                    keyboardType="number-pad"
                    maxLength={10}
                    value={dob}
                    onChangeText={handleDobChange}
                    editable={!submitting}
                  />
                  <TouchableOpacity
                    onPress={openDobPicker}
                    disabled={submitting}
                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    accessibilityLabel="Chọn ngày sinh"
                  >
                    <Ionicons name="calendar" size={20} color="#D9534F" />
                  </TouchableOpacity>
                </View>
                {Platform.OS === "ios" && (
                  <Modal
                    transparent
                    animationType="fade"
                    visible={iosPickerOpen}
                    onRequestClose={() => setIosPickerOpen(false)}
                  >
                    <Pressable
                      style={styles.pickerBackdrop}
                      onPress={() => setIosPickerOpen(false)}
                    >
                      <View style={styles.pickerSheet}>
                        <DateTimePicker
                          value={dobToDate(dob)}
                          mode="date"
                          display="inline"
                          maximumDate={new Date()}
                          minimumDate={MIN_DOB}
                          onChange={(_e, date) => {
                            if (date) setDob(formatDob(date));
                          }}
                        />
                        <TouchableOpacity
                          style={styles.pickerDone}
                          onPress={() => setIosPickerOpen(false)}
                        >
                          <Text style={styles.pickerDoneText}>Xong</Text>
                        </TouchableOpacity>
                      </View>
                    </Pressable>
                  </Modal>
                )}
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Giới tính</Text>
                <View style={styles.genderPill}>
                  <TouchableOpacity
                    style={styles.genderOption}
                    onPress={() => setGender("Nam")}
                    disabled={submitting}
                  >
                    <Text
                      style={[
                        styles.genderText,
                        gender === "Nam" && styles.genderSelected,
                      ]}
                    >
                      Nam
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.genderOption}
                    onPress={() => setGender("Nữ")}
                    disabled={submitting}
                  >
                    <Text
                      style={[
                        styles.genderText,
                        gender === "Nữ" && styles.genderSelected,
                      ]}
                    >
                      Nữ
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            <Text style={styles.label}>Địa chỉ</Text>
            <View style={styles.addressRow}>
              <TextInput
                style={[styles.pillInput, { flex: 1, marginBottom: 0 }]}
                placeholder="Nhập địa chỉ...."
                placeholderTextColor="#999"
                value={address}
                onChangeText={setAddress}
                editable={!submitting}
              />
              <Text style={styles.orText}>hoặc</Text>
              <TouchableOpacity
                style={[
                  styles.pinBtn,
                  (locating || submitting) && { opacity: 0.5 },
                ]}
                onPress={handleGetCurrentAddress}
                disabled={locating || submitting}
                activeOpacity={0.75}
              >
                {locating ? (
                  <ActivityIndicator size="small" color="#1A1A1A" />
                ) : (
                  <Ionicons name="location-outline" size={28} color="#1A1A1A" />
                )}
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Sở thích ăn uống</Text>
            <View style={styles.chipWrap}>
              {CATEGORY_OPTIONS.map((item) => {
                const active = selectedCategories.includes(item.id);
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => toggleChip(item.id, setSelectedCategories)}
                    disabled={submitting}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Khẩu vị đồ ăn</Text>
            <View style={styles.chipWrap}>
              {TASTE_OPTIONS.map((item) => {
                const active = selectedTastes.includes(item.id);
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => toggleChip(item.id, setSelectedTastes)}
                    disabled={submitting}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
              onPress={handleContinue}
              disabled={submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>Tiếp tục</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </Animated.View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pickerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "flex-end",
  },
  pickerSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 24,
    paddingTop: 8,
  },
  pickerDone: {
    alignSelf: "flex-end",
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  pickerDoneText: { color: "#198762", fontSize: 16, fontWeight: "700" },
  container: {
    flex: 1,
    backgroundColor: "#FAF7EE",
    paddingHorizontal: 24,
  },
  mascotWrapper: {
    alignSelf: "flex-start",
    zIndex: 10,
  },
  mamCircle: {
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
  mamBody: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#8CC63F",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 6,
  },
  mamSprout: {
    position: "absolute",
    top: -10,
    width: 10,
    height: 16,
    borderRadius: 6,
    backgroundColor: "#76B02A",
    transform: [{ rotate: "18deg" }],
  },
  mamArm: {
    position: "absolute",
    top: 30,
    width: 18,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#8CC63F",
  },
  mamFace: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: -4,
  },
  mamEye: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#222",
  },
  mamMouth: {
    width: 12,
    height: 8,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    backgroundColor: "#E85D56",
    marginTop: 4,
  },
  mamCheek: {
    position: "absolute",
    top: 38,
    width: 10,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#F49AC1",
  },
  speechBubble: {
    position: "absolute",
    top: 175,
    left: 68,
    right: 28,
    backgroundColor: "#DCDCDC",
    borderRadius: 6,
    padding: 16,
    paddingBottom: 12,
    zIndex: 5,
  },
  speechText: {
    fontSize: 14,
    lineHeight: 20,
    color: "#1A1A1A",
    fontWeight: "500",
  },
  tapHint: {
    fontSize: 10,
    color: "#888",
    marginTop: 14,
  },
  formContainer: {
    flex: 1,
    marginTop: 12,
  },
  formScroll: {
    paddingBottom: 44,
  },
  label: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1A1A1A",
    marginBottom: 8,
    marginLeft: 6,
  },
  pillInput: {
    backgroundColor: "#E6E4DC",
    borderWidth: 1,
    borderColor: "#D6D3C9",
    borderRadius: 24,
    height: 46,
    paddingHorizontal: 18,
    fontSize: 14,
    color: "#1A1A1A",
    marginBottom: 18,
  },
  twoColRow: {
    flexDirection: "row",
    gap: 14,
    marginBottom: 18,
  },
  dateBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E6E4DC",
    borderWidth: 1,
    borderColor: "#D6D3C9",
    borderRadius: 20,
    height: 46,
    paddingHorizontal: 14,
  },
  dateInput: {
    flex: 1,
    fontSize: 13,
    color: "#1A1A1A",
  },
  genderPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E6E4DC",
    borderWidth: 1,
    borderColor: "#D6D3C9",
    borderRadius: 20,
    height: 46,
    paddingHorizontal: 8,
  },
  genderOption: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    height: "100%",
  },
  genderText: {
    fontSize: 14,
    color: "#888888",
    fontWeight: "500",
  },
  genderSelected: {
    color: "#111111",
    fontWeight: "800",
  },
  addressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 18,
  },
  orText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1A1A1A",
  },
  pinBtn: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 18,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: "#E6E4DC",
    borderWidth: 1,
    borderColor: "#D6D3C9",
  },
  chipActive: {
    backgroundColor: "#198762",
    borderColor: "#198762",
  },
  chipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#333",
  },
  chipTextActive: {
    color: "#FFFFFF",
  },
  submitBtn: {
    backgroundColor: "#111111",
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 42,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginTop: 8,
  },
  submitBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
