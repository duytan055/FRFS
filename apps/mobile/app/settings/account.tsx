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

export default function AccountSettingsScreen() {
  const router = useRouter();
  const [nickname, setNickname] = useState("Nguyễn Văn A");
  const [phone, setPhone] = useState("0987 654 321");
  const [email, setEmail] = useState("nguyenvana@gmail.com");
  const [editingPhone, setEditingPhone] = useState(false);
  const [editingEmail, setEditingEmail] = useState(false);
  const [gender, setGender] = useState<"Nam" | "Nữ">("Nam");

  const handleSave = () => {
    setEditingPhone(false);
    setEditingEmail(false);
    Alert.alert("Thành công", "Đã lưu thay đổi thông tin tài khoản.");
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color="#1A1A1A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Tài khoản</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* Avatar + Nút sửa + ID */}
        <View style={styles.avatarSection}>
          <View style={styles.avatarCircle}>
            <Ionicons name="person-outline" size={44} color="#198762" />
            <TouchableOpacity
              style={styles.editAvatarBtn}
              onPress={() =>
                Alert.alert("Ảnh đại diện", "Chọn ảnh từ thư viện")
              }
            >
              <Ionicons name="create-outline" size={16} color="#1A1A1A" />
            </TouchableOpacity>
          </View>
          <Text style={styles.idText}>ID: 00001</Text>
        </View>

        <View style={styles.divider} />

        {/* Biệt danh */}
        <View style={styles.labelRow}>
          <Text style={styles.label}>Biệt danh</Text>
          <Text style={styles.hintText}>(đổi sau 30 ngày)</Text>
        </View>
        <TextInput
          style={styles.input}
          value={nickname}
          onChangeText={setNickname}
          placeholder="Nhập biệt danh"
        />

        {/* Số điện thoại + Nút Sửa */}
        <Text style={styles.label}>Số điện thoại</Text>
        <View style={styles.inlineRow}>
          <TextInput
            style={[
              styles.input,
              { flex: 1, marginBottom: 0 },
              !editingPhone && styles.disabledInput,
            ]}
            value={phone}
            onChangeText={setPhone}
            editable={editingPhone}
            keyboardType="phone-pad"
          />
          <TouchableOpacity
            style={styles.editBlackBtn}
            onPress={() => setEditingPhone(!editingPhone)}
          >
            <Text style={styles.editBlackText}>
              {editingPhone ? "Xong" : "Sửa"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Email + Nút Sửa */}
        <Text style={styles.label}>Email</Text>
        <View style={styles.inlineRow}>
          <TextInput
            style={[
              styles.input,
              { flex: 1, marginBottom: 0 },
              !editingEmail && styles.disabledInput,
            ]}
            value={email}
            onChangeText={setEmail}
            editable={editingEmail}
            keyboardType="email-address"
          />
          <TouchableOpacity
            style={styles.editBlackBtn}
            onPress={() => setEditingEmail(!editingEmail)}
          >
            <Text style={styles.editBlackText}>
              {editingEmail ? "Xong" : "Sửa"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Giới tính */}
        <View style={styles.genderRow}>
          <Text style={[styles.label, { marginBottom: 0 }]}>Giới tính</Text>
          <View style={styles.genderPill}>
            <TouchableOpacity
              style={[
                styles.genderOpt,
                gender === "Nam" && styles.genderOptActive,
              ]}
              onPress={() => setGender("Nam")}
            >
              <Text
                style={[
                  styles.genderText,
                  gender === "Nam" && styles.genderTextActive,
                ]}
              >
                Nam
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.genderOpt,
                gender === "Nữ" && styles.genderOptActive,
              ]}
              onPress={() => setGender("Nữ")}
            >
              <Text
                style={[
                  styles.genderText,
                  gender === "Nữ" && styles.genderTextActive,
                ]}
              >
                Nữ
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Nút Lưu */}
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
  scroll: { paddingBottom: 40 },
  avatarSection: { alignItems: "center", marginTop: 10 },
  avatarCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: "#C5D8CE",
    justifyContent: "center",
    alignItems: "center",
  },
  editAvatarBtn: {
    position: "absolute",
    right: -4,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  idText: { fontSize: 12, color: "#666", marginTop: 8, fontWeight: "600" },
  divider: { height: 1, backgroundColor: "#EEEEEE", marginVertical: 18 },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  label: { fontSize: 13, fontWeight: "700", color: "#1A1A1A", marginBottom: 6 },
  hintText: { fontSize: 10, color: "#888" },
  input: {
    backgroundColor: "#F3F3F3",
    borderWidth: 1,
    borderColor: "#E5E5E5",
    borderRadius: 10,
    height: 44,
    paddingHorizontal: 14,
    fontSize: 14,
    color: "#1A1A1A",
    marginBottom: 16,
  },
  disabledInput: { color: "#555" },
  inlineRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
  },
  editBlackBtn: {
    backgroundColor: "#111111",
    height: 36,
    paddingHorizontal: 18,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  editBlackText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  genderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 24,
    marginTop: 6,
    marginBottom: 36,
  },
  genderPill: {
    flexDirection: "row",
    backgroundColor: "#ECECEC",
    borderRadius: 16,
    padding: 3,
    width: 130,
  },
  genderOpt: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 14,
    alignItems: "center",
  },
  genderOptActive: { backgroundColor: "#FFFFFF" },
  genderText: { fontSize: 13, color: "#888", fontWeight: "600" },
  genderTextActive: { color: "#111111", fontWeight: "800" },
  saveBtn: {
    backgroundColor: "#111111",
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 46,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
  },
  saveBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
});
