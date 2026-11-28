import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { authApi } from "../../src/services/auth.service";

type GenderOption = "Nam" | "Nữ";

export default function AccountSettingsScreen() {
  const router = useRouter();
  const phoneInputRef = useRef<TextInput>(null);
  const emailInputRef = useRef<TextInput>(null);

  const [userId, setUserId] = useState("00001");
  const [nickname, setNickname] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [editingPhone, setEditingPhone] = useState(false);
  const [editingEmail, setEditingEmail] = useState(false);
  const [gender, setGender] = useState<GenderOption>("Nam");
  const [saving, setSaving] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);

  const applyUserData = (user: any) => {
    if (!user) return;
    if (user.id) setUserId(String(user.id).slice(0, 8));
    if (typeof user.fullName === "string" && user.fullName.trim()) {
      setNickname(user.fullName);
    }
    if (typeof user.phone === "string" && user.phone.trim()) {
      setPhone(user.phone);
    }
    if (typeof user.email === "string" && user.email.trim()) {
      setEmail(user.email);
    }
    if (user.gender === "Nam" || user.gender === "Nữ") {
      setGender(user.gender);
    }
  };

  useEffect(() => {
    let active = true;

    const loadUserInfo = async () => {
      try {
        const localUser = await authApi.getStoredUser();
        if (localUser && active) {
          applyUserData(localUser);
        }

        const remoteUser = await authApi.getProfile();
        if (remoteUser && active) {
          applyUserData(remoteUser);
          await authApi.saveStoredUser({
            ...localUser,
            ...remoteUser,
          });
        }
      } catch {
        // Giữ dữ liệu local nếu offline hoặc endpoint chưa sẵn sàng
      } finally {
        if (active) setLoadingProfile(false);
      }
    };

    loadUserInfo();
    return () => {
      active = false;
    };
  }, []);

  const toggleEditPhone = () => {
    const next = !editingPhone;
    setEditingPhone(next);
    if (next) {
      setTimeout(() => phoneInputRef.current?.focus(), 60);
    }
  };

  const toggleEditEmail = () => {
    const next = !editingEmail;
    setEditingEmail(next);
    if (next) {
      setTimeout(() => emailInputRef.current?.focus(), 60);
    }
  };

  const handleSave = async () => {
    const trimmedName = nickname.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      Alert.alert("Thông báo", "Vui lòng nhập biệt danh.");
      return;
    }

    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      Alert.alert("Thông báo", "Email chưa đúng định dạng.");
      return;
    }

    setEditingPhone(false);
    setEditingEmail(false);

    const payload = {
      fullName: trimmedName,
      phone: trimmedPhone,
      email: trimmedEmail,
      gender,
    };

    try {
      setSaving(true);
      await authApi.updateProfile(payload);
      const currentStored = (await authApi.getStoredUser()) || {};
      await authApi.saveStoredUser({ ...currentStored, ...payload });

      Alert.alert("Thành công", "Đã cập nhật thông tin tài khoản.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (error: any) {
      const currentStored = (await authApi.getStoredUser()) || {};
      await authApi.saveStoredUser({ ...currentStored, ...payload });

      const serverMsg =
        error?.response?.data?.message ||
        "Chưa đồng bộ được lên máy chủ, thông tin đã được lưu tạm trên thiết bị.";

      Alert.alert("Đã lưu cục bộ", serverMsg, [
        { text: "OK", onPress: () => router.back() },
      ]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
            disabled={saving}
          >
            <Ionicons name="chevron-back" size={24} color="#1A1A1A" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Tài khoản</Text>
          <View style={{ width: 32 }} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {/* Avatar + Nút sửa + ID */}
          <View style={styles.avatarSection}>
            <View style={styles.avatarCircle}>
              <Ionicons name="person-outline" size={44} color="#198762" />
              <TouchableOpacity
                style={styles.editAvatarBtn}
                disabled={saving}
                onPress={() =>
                  Alert.alert(
                    "Ảnh đại diện",
                    "Tính năng chọn ảnh đại diện đang được hoàn thiện.",
                  )
                }
              >
                <Ionicons name="create-outline" size={16} color="#1A1A1A" />
              </TouchableOpacity>
            </View>
            <Text style={styles.idText}>ID: {userId}</Text>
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
            placeholderTextColor="#999"
            editable={!saving && !loadingProfile}
          />

          {/* Số điện thoại + Nút Sửa */}
          <Text style={styles.label}>Số điện thoại</Text>
          <View style={styles.inlineRow}>
            <TextInput
              ref={phoneInputRef}
              style={[
                styles.input,
                { flex: 1, marginBottom: 0 },
                !editingPhone && styles.disabledInput,
              ]}
              value={phone}
              onChangeText={setPhone}
              editable={editingPhone && !saving}
              placeholder="Chưa cập nhật"
              placeholderTextColor="#999"
              keyboardType="phone-pad"
            />
            <TouchableOpacity
              style={styles.editBlackBtn}
              onPress={toggleEditPhone}
              disabled={saving}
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
              ref={emailInputRef}
              style={[
                styles.input,
                { flex: 1, marginBottom: 0 },
                !editingEmail && styles.disabledInput,
              ]}
              value={email}
              onChangeText={setEmail}
              editable={editingEmail && !saving}
              placeholder="Nhập email"
              placeholderTextColor="#999"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={styles.editBlackBtn}
              onPress={toggleEditEmail}
              disabled={saving}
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
                disabled={saving}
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
                disabled={saving}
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
      </KeyboardAvoidingView>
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
