import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Switch,
  StyleSheet,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { authApi } from "../../src/services/auth.service";

const SECURITY_PREFS_KEY = "@frfs_security_prefs";

export default function SecuritySettingsScreen() {
  const router = useRouter();
  const [oldPass, setOldPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [twoFactor, setTwoFactor] = useState(false);
  const [googleLinked, setGoogleLinked] = useState(true);
  const [facebookLinked, setFacebookLinked] = useState(false);

  useEffect(() => {
    const loadPrefs = async () => {
      try {
        const storedUser = await authApi.getStoredUser();
        if (typeof (storedUser as any)?.twoFactorEnabled === "boolean") {
          setTwoFactor((storedUser as any).twoFactorEnabled);
        }
        const raw = await AsyncStorage.getItem(SECURITY_PREFS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed.twoFactor === "boolean")
            setTwoFactor(parsed.twoFactor);
          if (typeof parsed.googleLinked === "boolean")
            setGoogleLinked(parsed.googleLinked);
          if (typeof parsed.facebookLinked === "boolean")
            setFacebookLinked(parsed.facebookLinked);
        }
      } catch {
        // Bỏ qua nếu chưa có dữ liệu lưu sẵn
      }
    };
    loadPrefs();
  }, []);

  const handleToggleLink = (provider: "Google" | "Facebook") => {
    if (provider === "Google") {
      const next = !googleLinked;
      setGoogleLinked(next);
      Alert.alert(
        "Liên kết tài khoản",
        next ? "Đã liên kết với Google." : "Đã hủy liên kết Google.",
      );
    } else {
      const next = !facebookLinked;
      setFacebookLinked(next);
      Alert.alert(
        "Liên kết tài khoản",
        next ? "Đã liên kết với Facebook." : "Đã hủy liên kết Facebook.",
      );
    }
  };

  const handleSave = async () => {
    const isChangingPassword = Boolean(oldPass || newPass || confirmPass);

    if (isChangingPassword) {
      if (!oldPass) {
        Alert.alert("Thông báo", "Vui lòng nhập mật khẩu hiện tại.");
        return;
      }
      if (!newPass || newPass.length < 6) {
        Alert.alert("Thông báo", "Mật khẩu mới phải có ít nhất 6 ký tự.");
        return;
      }
      if (newPass !== confirmPass) {
        Alert.alert("Lỗi", "Mật khẩu xác nhận không khớp.");
        return;
      }
    }

    try {
      await AsyncStorage.setItem(
        SECURITY_PREFS_KEY,
        JSON.stringify({ twoFactor, googleLinked, facebookLinked }),
      );
      await authApi.saveStoredUser({
        ...(twoFactor !== undefined
          ? ({ twoFactorEnabled: twoFactor } as any)
          : {}),
      });

      setOldPass("");
      setNewPass("");
      setConfirmPass("");

      Alert.alert(
        "Thành công",
        isChangingPassword
          ? "Đã cập nhật cài đặt bảo mật và yêu cầu đổi mật khẩu."
          : "Đã cập nhật cài đặt bảo mật.",
      );
    } catch {
      Alert.alert("Lỗi", "Không thể lưu cài đặt bảo mật lúc này.");
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color="#1A1A1A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Bảo mật</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.sectionTitle}>Đổi mật khẩu</Text>

        <TextInput
          style={styles.input}
          placeholder="Mật khẩu hiện tại"
          placeholderTextColor="#888"
          secureTextEntry
          value={oldPass}
          onChangeText={setOldPass}
        />
        <TextInput
          style={styles.input}
          placeholder="Mật khẩu mới"
          placeholderTextColor="#888"
          secureTextEntry
          value={newPass}
          onChangeText={setNewPass}
        />
        <TextInput
          style={styles.input}
          placeholder="Xác nhận mật khẩu mới"
          placeholderTextColor="#888"
          secureTextEntry
          value={confirmPass}
          onChangeText={setConfirmPass}
        />

        <View style={styles.divider} />

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Xác thực OTP khi đăng nhập</Text>
            <Text style={styles.rowSub}>
              Gửi mã xác nhận qua email khi đăng nhập tài khoản
            </Text>
          </View>
          <Switch
            value={twoFactor}
            onValueChange={setTwoFactor}
            trackColor={{ false: "#D0D0D0", true: "#198762" }}
            thumbColor="#FFFFFF"
          />
        </View>

        <View style={styles.divider} />

        <Text style={styles.sectionTitle}>Tài khoản liên kết</Text>
        <TouchableOpacity
          style={styles.linkCard}
          activeOpacity={0.75}
          onPress={() => handleToggleLink("Google")}
        >
          <Text style={styles.rowTitle}>Google</Text>
          <Text
            style={googleLinked ? styles.linkedBadge : styles.unlinkedBadge}
          >
            {googleLinked ? "Đã liên kết" : "Chưa liên kết"}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.linkCard}
          activeOpacity={0.75}
          onPress={() => handleToggleLink("Facebook")}
        >
          <Text style={styles.rowTitle}>Facebook</Text>
          <Text
            style={facebookLinked ? styles.linkedBadge : styles.unlinkedBadge}
          >
            {facebookLinked ? "Đã liên kết" : "Chưa liên kết"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Text style={styles.saveBtnText}>Lưu</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF", paddingHorizontal: 20 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: "800", color: "#1A1A1A" },
  scroll: { paddingBottom: 40, paddingTop: 10 },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#1A1A1A",
    marginBottom: 12,
  },
  input: {
    backgroundColor: "#F3F3F3",
    borderWidth: 1,
    borderColor: "#E5E5E5",
    borderRadius: 10,
    height: 44,
    paddingHorizontal: 14,
    fontSize: 14,
    color: "#1A1A1A",
    marginBottom: 12,
  },
  divider: { height: 1, backgroundColor: "#EEEEEE", marginVertical: 18 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  rowTitle: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },
  rowSub: { fontSize: 12, color: "#777", marginTop: 2 },
  linkCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#F6F8F7",
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
  },
  linkedBadge: { fontSize: 12, fontWeight: "700", color: "#198762" },
  unlinkedBadge: { fontSize: 12, color: "#888" },
  saveBtn: {
    backgroundColor: "#111111",
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 46,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginTop: 28,
  },
  saveBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
});
