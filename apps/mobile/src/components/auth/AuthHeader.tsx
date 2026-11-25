import React from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export default function AuthHeader() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={[styles.headerContainer, { paddingTop: insets.top + 8 }]}>
      {/* Tam giác chéo xanh cốm góc trên bên phải đúng chuẩn thiết kế */}
      <View style={styles.greenTriangle} />

      {/* Thanh trên cùng: Nút Home bên trái + version bên phải */}
      <View style={styles.topRow}>
        <TouchableOpacity
          style={styles.homeBtn}
          onPress={() => router.replace("/(tabs)")}
          activeOpacity={0.8}
        >
          <Ionicons name="home-outline" size={24} color="#1A1A1A" />
        </TouchableOpacity>
        <Text style={styles.versionText}>v1.0.0</Text>
      </View>

      {/* Vòng tròn trắng chứa ảnh Logo FRFS căn chính giữa */}
      <View style={styles.logoCircle}>
        <Image
          source={require("../../../assets/images/first-logo.jpeg")}
          style={styles.logoImage}
          resizeMode="contain"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  greenTriangle: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 0,
    height: 0,
    borderStyle: "solid",
    borderTopWidth: 300,
    borderLeftWidth: SCREEN_WIDTH * 0.86,
    borderTopColor: "#B3C354",
    borderLeftColor: "transparent",
  },
  topRow: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  homeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
  },
  versionText: {
    fontSize: 11,
    color: "#3F4A1E",
    fontWeight: "600",
  },
  logoCircle: {
    width: 132,
    height: 132,
    borderRadius: 66,
    backgroundColor: "#FAF7EE",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  logoImage: {
    width: 195,
    height: 195,
    marginTop: 14,
  },
});
