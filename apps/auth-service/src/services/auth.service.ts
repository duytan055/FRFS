import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../config/db";
import { redis } from "../config/redis";
import { sendOtpEmail } from "./mail.service";

const OTP_TTL_SECONDS = 5 * 60; // 300 giây = 5 phút

type OtpPurpose = "REGISTER" | "2FA";

const buildOtpKey = (email: string, purpose: OtpPurpose): string =>
  `otp:${purpose}:${email.trim().toLowerCase()}`;

const saveOtpWithTtl = async (
  email: string,
  purpose: OtpPurpose,
  code: string,
): Promise<void> => {
  await redis.set(buildOtpKey(email, purpose), code, "EX", OTP_TTL_SECONDS);
};

const verifyAndConsumeOtp = async (
  email: string,
  purpose: OtpPurpose,
  code: string,
): Promise<boolean> => {
  const key = buildOtpKey(email, purpose);
  const storedCode = await redis.get(key);
  if (!storedCode || storedCode !== code.trim()) {
    return false;
  }
  await redis.del(key);
  return true;
};

const generateOtpCode = (): string => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const signAccessToken = (userId: string, email: string): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("Thiếu cấu hình JWT_SECRET");
  }
  return jwt.sign({ userId, email }, secret, {
    expiresIn: "7d",
  });
};

export const registerUser = async (
  email: string,
  password: string,
  fullName: string,
) => {
  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: { profile: true },
  });

  if (existingUser && existingUser.isVerified) {
    throw new Error("Email này đã được đăng ký và kích hoạt");
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = existingUser
    ? await prisma.user.update({
        where: { email: normalizedEmail },
        data: {
          passwordHash,
          profile: {
            upsert: {
              create: { fullName },
              update: { fullName },
            },
          },
        },
      })
    : await prisma.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          isVerified: false,
          profile: {
            create: { fullName },
          },
        },
      });

  const code = generateOtpCode();
  await saveOtpWithTtl(normalizedEmail, "REGISTER", code);
  await sendOtpEmail(normalizedEmail, code, "REGISTER");

  return { userId: user.id, email: user.email };
};

export const verifyOtpAndActivate = async (
  email: string,
  code: string,
  purpose: OtpPurpose = "REGISTER",
) => {
  const normalizedEmail = email.trim().toLowerCase();
  const isValid = await verifyAndConsumeOtp(normalizedEmail, purpose, code);

  if (!isValid) {
    throw new Error("Mã OTP không chính xác hoặc đã hết hạn");
  }

  const user =
    purpose === "REGISTER"
      ? await prisma.user.update({
          where: { email: normalizedEmail },
          data: { isVerified: true },
          include: { profile: true },
        })
      : await prisma.user.findUniqueOrThrow({
          where: { email: normalizedEmail },
          include: { profile: true },
        });

  const accessToken = signAccessToken(user.id, user.email);

  return {
    accessToken,
    user: {
      id: user.id,
      email: user.email,
      hasCompletedOnboarding: user.hasCompletedOnboarding,
      twoFactorEnabled: user.twoFactorEnabled,
      profile: user.profile,
    },
  };
};

export const loginUser = async (email: string, password: string) => {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: { profile: true },
  });

  if (!user) {
    throw new Error("Email hoặc mật khẩu không chính xác");
  }

  if (user.status === "LOCKED") {
    throw new Error("Tài khoản của bạn đã bị khóa");
  }

  if (!user.isVerified) {
    throw new Error("Tài khoản chưa xác thực OTP. Vui lòng kiểm tra email");
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new Error("Email hoặc mật khẩu không chính xác");
  }

  if (user.twoFactorEnabled) {
    const code = generateOtpCode();
    await saveOtpWithTtl(normalizedEmail, "2FA", code);
    await sendOtpEmail(normalizedEmail, code, "2FA");

    return {
      requires2FA: true,
      email: user.email,
      message: "Vui lòng nhập mã OTP 2FA vừa gửi về email",
    };
  }

  const accessToken = signAccessToken(user.id, user.email);

  return {
    requires2FA: false,
    accessToken,
    user: {
      id: user.id,
      email: user.email,
      hasCompletedOnboarding: user.hasCompletedOnboarding,
      twoFactorEnabled: user.twoFactorEnabled,
      profile: user.profile,
    },
  };
};

export const resendOtp = async (
  email: string,
  purpose: OtpPurpose = "REGISTER",
) => {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) {
    throw new Error("Email không hợp lệ");
  }

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user) {
    throw new Error("Không tìm thấy tài khoản tương ứng với email này");
  }

  if (purpose === "REGISTER" && user.isVerified) {
    throw new Error("Tài khoản này đã được kích hoạt");
  }

  if (purpose === "2FA" && user.status === "LOCKED") {
    throw new Error("Tài khoản của bạn đã bị khóa");
  }

  const code = generateOtpCode();
  await saveOtpWithTtl(normalizedEmail, purpose, code);
  await sendOtpEmail(normalizedEmail, code, purpose);

  return {
    email: normalizedEmail,
    purpose,
    expiresInSeconds: OTP_TTL_SECONDS,
    message: "Đã gửi lại mã OTP mới (hiệu lực 5 phút)",
  };
};
