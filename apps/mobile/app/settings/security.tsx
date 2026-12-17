import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Switch,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { authApi } from "../../src/services/auth.service";

const SECURITY_PREFS_KEY = "@frfs_security_prefs";

export default function SecuritySettingsScreen() {
  const router = useRouter();
  const [twoFactor, setTwoFactor] = useState(false);
  const [saving, setSaving] = useState(false);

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
          if (typeof parsed.twoFactor === "boolean") {
            setTwoFactor(parsed.twoFactor);
          }
        }
      } catch {
        // Bỏ qua nếu chưa có dữ liệu lưu sẵn
      }
    };
    loadPrefs();
  }, []);

  const handleSave = async () => {
    try {
      setSaving(true);
      await AsyncStorage.setItem(
        SECURITY_PREFS_KEY,
        JSON.stringify({ twoFactor }),
      );
      await authApi.saveStoredUser({
        twoFactorEnabled: twoFactor,
      } as any);

      Alert.alert("Thành công", "Đã cập nhật cài đặt bảo mật.");
    } catch {
      Alert.alert("Lỗi", "Không thể lưu cài đặt bảo mật lúc này.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          disabled={saving}
        >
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
        <Text style={styles.sectionTitle}>Mật khẩu & Xác thực</Text>

        <TouchableOpacity
          style={styles.actionCard}
          activeOpacity={0.75}
          onPress={() => router.push("/settings/change-password" as never)}
          disabled={saving}
        >
          <View style={styles.cardLeft}>
            <Ionicons name="key-outline" size={20} color="#198762" />
            <View>
              <Text style={styles.rowTitle}>Đổi mật khẩu (OTP)</Text>
              <Text style={styles.rowSub}>
                Xác thực mã OTP 6 số gửi qua email hiện tại
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#999" />
        </TouchableOpacity>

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
            disabled={saving}
          />
        </View>

        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.7 }]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.85}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.saveBtnText}>Lưu</Text>
          )}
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
  actionCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#F6F8F7",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E6EFEA",
  },
  cardLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  divider: { height: 1, backgroundColor: "#EEEEEE", marginVertical: 18 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  rowTitle: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },
  rowSub: { fontSize: 12, color: "#777", marginTop: 2 },
  saveBtn: {
    backgroundColor: "#111111",
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 46,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginTop: 32,
  },
  saveBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
});
