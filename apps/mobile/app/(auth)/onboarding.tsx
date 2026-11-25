import React, { useRef, useState } from "react";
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
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";

// Component nhân vật trợ lý ảo Mầm (có thể thay bằng <Image source={require('../../../assets/images/mam.png')} ... /> nếu muốn)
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
        {/* Mầm lá trên đỉnh đầu */}
        <View style={styles.mamSprout} />
        {/* Hai tay nhỏ vẫy chào */}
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
        {/* Mắt, má hồng và miệng cười */}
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

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // Trạng thái bước: 'intro' (Màn 1) -> 'form' (Màn 2)
  const [step, setStep] = useState<"intro" | "form">("intro");
  const animProgress = useRef(new Animated.Value(0)).current; // 0 = Intro, 1 = Form

  // Dữ liệu form nhập liệu
  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState<"Nam" | "Nữ" | null>(null);
  const [address, setAddress] = useState("");
  const [locating, setLocating] = useState(false);

  // Chuyển mượt từ màn Intro sang Form nhập liệu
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

  // Tự động định dạng ngày sinh DD/MM/YY khi gõ số
  const handleDobChange = (text: string) => {
    const digits = text.replace(/\D/g, "").slice(0, 6);
    if (digits.length <= 2) setDob(digits);
    else if (digits.length <= 4)
      setDob(`${digits.slice(0, 2)}/${digits.slice(2)}`);
    else
      setDob(`${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`);
  };

  // Lấy địa chỉ nhanh bằng GPS khi bấm biểu tượng định vị bên cạnh ô Địa chỉ
  const handleGetCurrentAddress = async () => {
    try {
      setLocating(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setAddress("Quy Nhơn, Bình Định");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const reverse = await Location.reverseGeocodeAsync({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });
      if (reverse.length > 0) {
        const place = reverse[0];
        const formatted = [
          place.street,
          place.district,
          place.city || place.region,
        ]
          .filter(Boolean)
          .join(", ");
        setAddress(formatted || "Quy Nhơn, Bình Định");
      } else {
        setAddress("Quy Nhơn, Bình Định");
      }
    } catch {
      setAddress("Quy Nhơn, Bình Định");
    } finally {
      setLocating(false);
    }
  };

  // Hoàn tất và chuyển sang trang Hồ sơ cá nhân kèm tên người dùng vừa nhập
  const handleContinue = () => {
    router.replace({
      pathname: "/(tabs)/profile",
      params: {
        loggedIn: "true",
        userName: fullName.trim() || "Nguyễn Văn A",
      },
    });
  };

  // Hiệu ứng trượt + thu nhỏ nhân vật Mầm từ giữa màn hình lên góc trên bên trái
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
      {/* Màn 1: Khung thoại giới thiệu của Mầm (ẩn dần khi chuyển sang form) */}
      {step === "intro" && (
        <Animated.View style={[styles.speechBubble, { opacity: introOpacity }]}>
          <Text style={styles.speechText}>
            Xin chào, tớ là Mầm, trợ lí hỗ trợ bạn. Cho phép mình được làm quen
            với bạn trước khi bắt đầu nhé ?
          </Text>
          <Text style={styles.tapHint}>Nhấp để tiếp tục</Text>
        </Animated.View>
      )}

      {/* Nhân vật Mầm: Tự động thu nhỏ & đẩy lên góc trên bên trái */}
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

      {/* Màn 2: Các ô nhập liệu trượt lên */}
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
          >
            {/* Họ và Tên */}
            <Text style={styles.label}>Họ và Tên</Text>
            <TextInput
              style={styles.pillInput}
              placeholder="Nhập tên"
              placeholderTextColor="#999"
              value={fullName}
              onChangeText={setFullName}
            />

            {/* Hàng 2 cột: Ngày sinh + Giới tính */}
            <View style={styles.twoColRow}>
              <View style={{ flex: 1.15 }}>
                <Text style={styles.label}>Ngày sinh</Text>
                <View style={styles.dateBox}>
                  <TextInput
                    style={styles.dateInput}
                    placeholder="DD/MM/YY"
                    placeholderTextColor="#999"
                    keyboardType="number-pad"
                    value={dob}
                    onChangeText={handleDobChange}
                  />
                  <Ionicons name="calendar" size={20} color="#D9534F" />
                </View>
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Giới tính</Text>
                <View style={styles.genderPill}>
                  <TouchableOpacity
                    style={styles.genderOption}
                    onPress={() => setGender("Nam")}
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

            {/* Địa chỉ + Nút GPS */}
            <Text style={styles.label}>Địa chỉ</Text>
            <View style={styles.addressRow}>
              <TextInput
                style={[styles.pillInput, { flex: 1, marginBottom: 0 }]}
                placeholder="Nhập địa chỉ...."
                placeholderTextColor="#999"
                value={address}
                onChangeText={setAddress}
              />
              <Text style={styles.orText}>hoặc</Text>
              <TouchableOpacity
                style={styles.pinBtn}
                onPress={handleGetCurrentAddress}
                activeOpacity={0.75}
              >
                {locating ? (
                  <ActivityIndicator size="small" color="#1A1A1A" />
                ) : (
                  <Ionicons name="location-outline" size={28} color="#1A1A1A" />
                )}
              </TouchableOpacity>
            </View>

            {/* Nút Tiếp tục */}
            <TouchableOpacity
              style={styles.submitBtn}
              onPress={handleContinue}
              activeOpacity={0.85}
            >
              <Text style={styles.submitBtnText}>Tiếp tục</Text>
            </TouchableOpacity>
          </ScrollView>
        </Animated.View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
    paddingBottom: 40,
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
    marginBottom: 20,
  },
  twoColRow: {
    flexDirection: "row",
    gap: 14,
    marginBottom: 20,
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
    marginBottom: 42,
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
  submitBtn: {
    backgroundColor: "#111111",
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 42,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
  },
  submitBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
