import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import AuthHeader from "../../src/components/auth/AuthHeader";

export default function OtpScreen() {
  const router = useRouter();
  const { phone } = useLocalSearchParams<{ phone?: string }>();
  const [otp, setOtp] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(60);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const handleConfirm = () => {
    router.replace("/(auth)/onboarding");
  };

  const maskedPhone = phone ? `*******${phone.slice(-3)}` : "********** ***";

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <AuthHeader />

        <Text style={styles.title}>Xác thực OTP</Text>
        <Text style={styles.subtitle}>Đã gửi mã OTP về {maskedPhone}</Text>

        <View style={styles.form}>
          <TextInput
            style={styles.otpInput}
            placeholder="Mã OTP"
            placeholderTextColor="#999"
            keyboardType="number-pad"
            maxLength={6}
            value={otp}
            onChangeText={setOtp}
          />

          <View style={styles.actionRow}>
            <View>
              <Text style={styles.timerText}>
                Gửi lại sau {secondsLeft} giây
              </Text>
              <TouchableOpacity
                disabled={secondsLeft > 0}
                onPress={() => setSecondsLeft(60)}
              >
                <Text
                  style={[
                    styles.resendText,
                    secondsLeft > 0 && { opacity: 0.45 },
                  ]}
                >
                  Gửi Lại
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={handleConfirm}
              activeOpacity={0.85}
            >
              <Text style={styles.confirmText}>Xác Nhận</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF7EE" },
  scroll: { flexGrow: 1, paddingBottom: 32 },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "#1A1A1A",
    textAlign: "center",
    marginTop: 18,
  },
  subtitle: {
    fontSize: 13,
    color: "#333",
    textAlign: "center",
    marginTop: 8,
    marginBottom: 20,
  },
  form: { paddingHorizontal: 32 },
  otpInput: {
    backgroundColor: "#ECE9E1",
    borderWidth: 1,
    borderColor: "#DCD8CE",
    borderRadius: 6,
    height: 48,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 4,
    color: "#1A1A1A",
    marginBottom: 18,
  },
  actionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  timerText: { fontSize: 11, fontWeight: "700", color: "#1A1A1A" },
  resendText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#2E7D67",
    marginTop: 2,
  },
  confirmBtn: {
    backgroundColor: "#111111",
    height: 42,
    borderRadius: 10,
    paddingHorizontal: 28,
    justifyContent: "center",
    alignItems: "center",
  },
  confirmText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
});
