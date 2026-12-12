import React, { useCallback, useRef, useState } from "react";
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
  Image,
} from "react-native";
import type { ComponentRef } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { authApi, UserProfile } from "../../src/services/auth.service";

type GenderOption = "Nam" | "Nữ";

export default function AccountSettingsScreen() {
  const router = useRouter();
  const phoneInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const emailInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [userId, setUserId] = useState("00001");
  const [nickname, setNickname] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [avatarUri, setAvatarUri] = useState("");
  const [selectedNewAvatar, setSelectedNewAvatar] = useState<string | null>(
    null,
  );
  const [editingPhone, setEditingPhone] = useState(false);
  const [editingEmail, setEditingEmail] = useState(false);
  const [gender, setGender] = useState<GenderOption>("Nam");
  const [saving, setSaving] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);

  const applyUserData = useCallback((user: Partial<UserProfile> | null) => {
    if (!user) return;
    if (user.id) setUserId(String(user.id).slice(0, 8));
    if (typeof user.fullName === "string") {
      setNickname(user.fullName);
    }
    if (typeof user.phone === "string") {
      setPhone(user.phone);
    }
    if (typeof user.email === "string") {
      setEmail(user.email);
    }
    if (typeof user.avatarUrl === "string") {
      setAvatarUri(user.avatarUrl);
    }
    if (user.gender === "Nam" || user.gender === "Nữ") {
      setGender(user.gender);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const loadUserInfo = async () => {
        try {
          setLoadingProfile(true);
          const localUser = await authApi.getStoredUser();
          if (localUser && active) {
            applyUserData(localUser);
          }

          const remoteUser = await authApi.getProfile();
          if (remoteUser && active) {
            applyUserData(remoteUser);
          }
        } catch {
          // Giữ dữ liệu local nếu mất mạng hoặc chưa có token
        } finally {
          if (active) setLoadingProfile(false);
        }
      };

      loadUserInfo();
      return () => {
        active = false;
      };
    }, [applyUserData]),
  );

  const handlePickAvatar = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Quyền truy cập ảnh",
          "Vui lòng cấp quyền truy cập thư viện ảnh để chọn ảnh đại diện.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        const uri = result.assets[0].uri;
        setAvatarUri(uri);
        setSelectedNewAvatar(uri);
      }
    } catch {
      Alert.alert("Lỗi", "Không thể mở thư viện ảnh lúc này.");
    }
  };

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

    if (trimmedPhone && !/^[0-9+\-\s]{8,15}$/.test(trimmedPhone)) {
      Alert.alert("Thông báo", "Số điện thoại chưa hợp lệ.");
      return;
    }

    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      Alert.alert("Thông báo", "Email chưa đúng định dạng.");
      return;
    }

    setEditingPhone(false);
    setEditingEmail(false);

    const payload: Partial<UserProfile> = {
      fullName: trimmedName,
      phone: trimmedPhone,
      email: trimmedEmail,
      gender,
    };

    try {
      setSaving(true);
      let finalAvatar = avatarUri;

      if (selectedNewAvatar) {
        const uploadRes = await authApi.uploadAvatar(selectedNewAvatar);
        finalAvatar =
          uploadRes?.avatarUrl ||
          uploadRes?.profile?.avatarUrl ||
          selectedNewAvatar;
        setSelectedNewAvatar(null);
      }

      const savedUser = await authApi.updateProfile({
        ...payload,
        ...(finalAvatar ? { avatarUrl: finalAvatar } : {}),
      });

      // Cập nhật lại ngay trên trang hiện tại
      applyUserData(savedUser);

      Alert.alert("Thành công", "Đã cập nhật thông tin tài khoản.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (error: any) {
      const serverMsg =
        error?.response?.data?.message ||
        error?.message ||
        "Không thể cập nhật thông tin lên máy chủ.";

      Alert.alert("Cập nhật thất bại", serverMsg);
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
          <View style={styles.avatarSection}>
            <View style={styles.avatarCircle}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
              ) : (
                <Ionicons name="person-outline" size={44} color="#198762" />
              )}
              <TouchableOpacity
                style={styles.editAvatarBtn}
                disabled={saving}
                onPress={handlePickAvatar}
              >
                <Ionicons name="create-outline" size={16} color="#1A1A1A" />
              </TouchableOpacity>
            </View>
            <Text style={styles.idText}>ID: {userId}</Text>
          </View>

          <View style={styles.divider} />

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
    overflow: "visible",
  },
  avatarImg: {
    width: 90,
    height: 90,
    borderRadius: 45,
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
