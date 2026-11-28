export const sendOtpEmail = async (
  email: string,
  code: string,
  purpose: "REGISTER" | "RESET_PASSWORD" | "2FA",
): Promise<void> => {
  console.log(`\n========================================`);
  console.log(`📧 [DEV OTP - ${purpose}] Gửi tới: ${email}`);
  console.log(`🔑 Mã xác thực OTP: ${code} (Hết hạn sau 5 phút)`);
  console.log(`========================================\n`);
};
