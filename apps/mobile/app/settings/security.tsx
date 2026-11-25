import React, { useState } from "react";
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

export default function SecuritySettingsScreen() {
  const router = useRouter();
  const [oldPass, setOldPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [twoFactor, setTwoFactor] = useState(true);

  const handleSave = () => {
    if (newPass && newPass !== confirmPass) {
      Alert.alert("Lỗi", "Mật khẩu xác nhận không khớp.");
      return;
    }
    Alert.alert("Thành công", "Đã cập nhật cài đặt bảo mật.");
    setOldPass("");
    setNewPass("");
    setConfirmPass("");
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

        {/* Xác thực 2 lớp */}
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Xác thực OTP khi đăng nhập</Text>
            <Text style={styles.rowSub}>
              Gửi mã xác nhận qua SMS khi đăng nhập thiết bị mới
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

        {/* Liên kết tài khoản */}
        <Text style={styles.sectionTitle}>Tài khoản liên kết</Text>
        <View style={styles.linkCard}>
          <Text style={styles.rowTitle}>Google</Text>
          <Text style={styles.linkedBadge}>Đã liên kết</Text>
        </View>
        <View style={styles.linkCard}>
          <Text style={styles.rowTitle}>Facebook</Text>
          <Text style={styles.unlinkedBadge}>Chưa liên kết</Text>
        </View>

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
