import crypto from "crypto";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { prisma } from "../config/db";
import { redis } from "../config/redis";
import { sendOtpEmail } from "./mail.service";
import {
  hashPassword,
  validatePassword,
  verifyPassword,
} from "../utils/password";

const OTP_TTL_SECONDS = 5 * 60; // 300 giây = 5 phút
const OTP_EXPIRES_MINUTES = 5;
const OTP_MAX_FAILED_ATTEMPTS = 5;
const OTP_LOCK_SECONDS = 15 * 60;
const LOGIN_MAX_FAILED_ATTEMPTS = 5;
const LOGIN_LOCK_SECONDS = 15 * 60;
const MIN_EMAIL_LENGTH = 6;
const MAX_EMAIL_LENGTH = 254;

const googleClient = new OAuth2Client();

const ALLOWED_GOOGLE_AUDIENCES = [
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_ANDROID_CLIENT_ID,
  process.env.GOOGLE_WEB_CLIENT_ID,
].filter((v): v is string => Boolean(v && v.trim().length > 0));

// Bỏ các trường nhạy cảm trước khi trả user về cho client
const toPublicUser = <T extends { passwordHash?: string | null }>(
  user: T,
): Omit<T, "passwordHash"> => {
  const { passwordHash: _passwordHash, ...rest } = user;
  return rest;
};

export type OtpPurpose =
  | "REGISTER"
  | "RESET_PASSWORD"
  | "FORGOT_PASSWORD"
  | "CHANGE_PASSWORD"
  | "CHANGE_EMAIL"
  | "2FA";

export type SocialProvider = "google";

interface VerifiedSocialProfile {
  provider: SocialProvider;
  providerId: string;
  email: string | null;
  emailVerified: boolean;
  fullName: string | null;
  avatarUrl: string | null;
}

const ALLOWED_PURPOSES: OtpPurpose[] = [
  "REGISTER",
  "RESET_PASSWORD",
  "FORGOT_PASSWORD",
  "CHANGE_PASSWORD",
  "CHANGE_EMAIL",
  "2FA",
];

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

export const normalizeOtpPurpose = (purpose?: string): OtpPurpose => {
  if (purpose && ALLOWED_PURPOSES.includes(purpose as OtpPurpose)) {
    return purpose as OtpPurpose;
  }
  return "REGISTER";
};

const buildOtpKey = (email: string, purpose: OtpPurpose): string =>
  `otp:${purpose}:${normalizeEmail(email)}`;

const buildOtpAttemptKey = (email: string, purpose: OtpPurpose): string =>
  `otp:attempts:${purpose}:${normalizeEmail(email)}`;

const buildOtpLockKey = (email: string, purpose: OtpPurpose): string =>
  `otp:lock:${purpose}:${normalizeEmail(email)}`;

const buildLoginAttemptKey = (email: string): string =>
  `auth:login:attempts:${normalizeEmail(email)}`;

const buildLoginLockKey = (email: string): string =>
  `auth:login:lock:${normalizeEmail(email)}`;

const createAccountLockedError = (): Error & { code: string } =>
  Object.assign(new Error("Tài khoản của bạn đã bị khóa"), {
    code: "ACCOUNT_LOCKED",
  });

const createOtpLockedError = (retryAfterSeconds: number): Error & {
  code: string;
  retryAfterSeconds: number;
} =>
  Object.assign(
    new Error(
      `Bạn đã nhập sai mã OTP quá ${OTP_MAX_FAILED_ATTEMPTS} lần. Vui lòng thử lại sau ${Math.ceil(retryAfterSeconds / 60)} phút.`,
    ),
    { code: "OTP_TEMPORARILY_LOCKED", retryAfterSeconds },
  );

const createOtpAttemptError = (attemptsRemaining: number): Error & {
  code: string;
  attemptsRemaining: number;
} =>
  Object.assign(
    new Error(
      `Mã OTP không chính xác hoặc đã hết hạn. Bạn còn ${attemptsRemaining} lần thử trước khi bị khóa OTP ${Math.ceil(OTP_LOCK_SECONDS / 60)} phút.`,
    ),
    { code: "OTP_INVALID", attemptsRemaining },
  );

const createLoginLockedError = (retryAfterSeconds: number): Error & {
  code: string;
  retryAfterSeconds: number;
} =>
  Object.assign(
    new Error(
      `Tài khoản tạm khóa do nhập sai mật khẩu quá ${LOGIN_MAX_FAILED_ATTEMPTS} lần. Vui lòng thử lại sau ${Math.ceil(retryAfterSeconds / 60)} phút.`,
    ),
    { code: "LOGIN_TEMPORARILY_LOCKED", retryAfterSeconds },
  );

const createInvalidPasswordError = (
  attemptsRemaining: number,
): Error & { code: string; attemptsRemaining: number } =>
  Object.assign(
    new Error(
      `Mật khẩu không chính xác. Bạn còn ${attemptsRemaining} lần thử trước khi tài khoản tạm khóa ${Math.ceil(LOGIN_LOCK_SECONDS / 60)} phút.`,
    ),
    { code: "INVALID_CREDENTIALS", attemptsRemaining },
  );

const createCredentialValidationError = (
  message: string,
): Error & { code: string } =>
  Object.assign(new Error(message), { code: "INVALID_AUTH_INPUT" });

const validateEmail = (email: string): string => {
  if (
    typeof email !== "string" ||
    !email.trim() ||
    email.trim().length < MIN_EMAIL_LENGTH ||
    email.trim().length > MAX_EMAIL_LENGTH
  ) {
    throw createCredentialValidationError(
      `Email phải có từ ${MIN_EMAIL_LENGTH} đến ${MAX_EMAIL_LENGTH} ký tự`,
    );
  }

  const normalizedEmail = normalizeEmail(email);
  const [localPart, domain] = normalizedEmail.split("@");
  const domainLabels = domain?.split(".") ?? [];
  const emailPattern =
    /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/i;

  if (
    !emailPattern.test(normalizedEmail) ||
    localPart.length > 64 ||
    !domain ||
    domain.length > 253 ||
    domainLabels.some((label) => label.length > 63)
  ) {
    throw createCredentialValidationError("Email không hợp lệ");
  }

  return normalizedEmail;
};

const validateCredentials = (email: string, password: string): string => {
  const normalizedEmail = validateEmail(email);
  validatePassword(password);
  return normalizedEmail;
};

const saveOtpWithTtl = async (
  email: string,
  purpose: OtpPurpose,
  code: string,
): Promise<void> => {
  await redis.set(buildOtpKey(email, purpose), code, "EX", OTP_TTL_SECONDS);
};

const sendOtpSafely = async (
  email: string,
  purpose: OtpPurpose,
  code: string,
): Promise<void> => {
  const targetEmail = normalizeEmail(email);
  const retryAfterSeconds = await redis.ttl(
    buildOtpLockKey(targetEmail, purpose),
  );
  if (retryAfterSeconds > 0) {
    throw createOtpLockedError(retryAfterSeconds);
  }

  await saveOtpWithTtl(targetEmail, purpose, code);
  try {
    await sendOtpEmail(targetEmail, code, purpose, OTP_EXPIRES_MINUTES);
  } catch (error) {
    await redis.del(buildOtpKey(targetEmail, purpose));
    throw error;
  }
};

const verifyAndConsumeOtp = async (
  email: string,
  purpose: OtpPurpose,
  code: string,
): Promise<boolean> => {
  const result = await redis.eval(
    `
    local lockTtl = redis.call("TTL", KEYS[3])
    if lockTtl > 0 then
      return {-1, 0, lockTtl}
    end
    local storedCode = redis.call("GET", KEYS[1])
    if storedCode and storedCode == ARGV[1] then
      redis.call("DEL", KEYS[1], KEYS[2], KEYS[3])
      return {1, tonumber(ARGV[3]), 0}
    end
    local attempts = redis.call("INCR", KEYS[2])
    if attempts == 1 then
      redis.call("EXPIRE", KEYS[2], tonumber(ARGV[2]))
    end
    if attempts >= tonumber(ARGV[3]) then
      redis.call("SET", KEYS[3], "1", "EX", tonumber(ARGV[2]))
      return {-1, 0, tonumber(ARGV[2])}
    end
    return {0, tonumber(ARGV[3]) - attempts, 0}
    `,
    3,
    buildOtpKey(email, purpose),
    buildOtpAttemptKey(email, purpose),
    buildOtpLockKey(email, purpose),
    code.trim(),
    OTP_LOCK_SECONDS,
    OTP_MAX_FAILED_ATTEMPTS,
  );

  if (!Array.isArray(result)) {
    throw new Error("Không thể đọc số lần thử OTP từ Redis");
  }
  const [status, attemptsRemaining, retryAfterSeconds] = result.map(Number);

  if (status === -1) {
    throw createOtpLockedError(retryAfterSeconds);
  }
  if (status === 0) {
    throw createOtpAttemptError(attemptsRemaining);
  }

  return status === 1;
};

const checkLoginLock = async (email: string): Promise<void> => {
  const retryAfterSeconds = await redis.ttl(buildLoginLockKey(email));
  if (retryAfterSeconds > 0) {
    throw createLoginLockedError(retryAfterSeconds);
  }
};

const clearLoginAttempts = async (email: string): Promise<void> => {
  await redis.del(buildLoginAttemptKey(email), buildLoginLockKey(email));
};

const recordFailedLogin = async (
  email: string,
): Promise<{ attemptsRemaining: number; retryAfterSeconds: number }> => {
  const result = await redis.eval(
    `
    local lockTtl = redis.call("TTL", KEYS[2])
    if lockTtl > 0 then
      return {-1, 0, lockTtl}
    end
    local attempts = redis.call("INCR", KEYS[1])
    if attempts == 1 then
      redis.call("EXPIRE", KEYS[1], tonumber(ARGV[1]))
    end
    if attempts >= tonumber(ARGV[2]) then
      redis.call("SET", KEYS[2], "1", "EX", tonumber(ARGV[1]))
      return {-1, 0, tonumber(ARGV[1])}
    end
    return {0, tonumber(ARGV[2]) - attempts, 0}
    `,
    2,
    buildLoginAttemptKey(email),
    buildLoginLockKey(email),
    LOGIN_LOCK_SECONDS,
    LOGIN_MAX_FAILED_ATTEMPTS,
  );

  if (!Array.isArray(result)) {
    throw new Error("Không thể đọc số lần đăng nhập sai từ Redis");
  }
  const [status, attemptsRemaining, retryAfterSeconds] = result.map(Number);
  if (status === -1) {
    return { attemptsRemaining, retryAfterSeconds };
  }
  return { attemptsRemaining, retryAfterSeconds: 0 };
};

const generateOtpCode = (): string => {
  return crypto.randomInt(100000, 1000000).toString();
};

const getJwtSecret = (): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("Thiếu cấu hình JWT_SECRET");
  }
  return secret;
};

const signAccessToken = (
  userId: string,
  email: string,
  role: string = "USER",
): string => {
  return jwt.sign({ userId, email, role }, getJwtSecret(), {
    expiresIn: "7d",
  });
};

const signResetToken = (userId: string, email: string): string => {
  return jwt.sign(
    { userId, email, purpose: "FORGOT_PASSWORD" },
    getJwtSecret(),
    {
      expiresIn: "10m",
    },
  );
};

export const registerUser = async (
  email: string,
  password: string,
  fullName: string,
) => {
  const normalizedEmail = validateCredentials(email, password);
  const trimmedName = fullName.trim();
  if (!trimmedName) {
    throw new Error("Vui lòng nhập họ tên");
  }

  const existed = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existed) {
    if (existed.status === "LOCKED") {
      throw new Error("Tài khoản của bạn đã bị khóa");
    }
    if (existed.isVerified) {
      throw new Error("Email này đã được đăng ký");
    }

    const code = generateOtpCode();
    await sendOtpSafely(normalizedEmail, "REGISTER", code);
    return {
      userId: existed.id,
      email: normalizedEmail,
      expiresInSeconds: OTP_TTL_SECONDS,
    };
  }

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({
    data: {
      email: normalizedEmail,
      passwordHash,
      isVerified: false,
      profile: {
        create: { fullName: trimmedName },
      },
    },
    select: { id: true, email: true, isVerified: true },
  });

  const code = generateOtpCode();
  await sendOtpSafely(normalizedEmail, "REGISTER", code);

  return {
    userId: user.id,
    email: user.email,
    expiresInSeconds: OTP_TTL_SECONDS,
  };
};

export const verifyOtpAndActivate = async (
  email: string,
  code: string,
  purposeInput?: string,
) => {
  const normalizedEmail = validateEmail(email);
  const purpose = normalizeOtpPurpose(purposeInput);

  const isValid = await verifyAndConsumeOtp(normalizedEmail, purpose, code);
  if (!isValid) {
    throw new Error("Mã OTP không chính xác hoặc đã hết hạn");
  }

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: { profile: true },
  });
  if (!user) {
    throw new Error("Không tìm thấy tài khoản");
  }
  if (user.status === "LOCKED") {
    throw createAccountLockedError();
  }

  const updatedUser =
    purpose === "REGISTER" && !user.isVerified
      ? await prisma.user.update({
          where: { id: user.id },
          data: { isVerified: true },
          include: { profile: true },
        })
      : user;

  const accessToken = signAccessToken(updatedUser.id, updatedUser.email!, updatedUser.role);
  return {
    accessToken,
    user: toPublicUser(updatedUser),
  };
};

export const resendOtp = async (email: string, purposeInput?: string) => {
  const normalizedEmail = validateEmail(email);
  const purpose = normalizeOtpPurpose(purposeInput);

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });
  if (!user) {
    throw new Error("Không tìm thấy tài khoản với email này");
  }
  if (user.status === "LOCKED") {
    throw new Error("Tài khoản của bạn đã bị khóa");
  }

  const code = generateOtpCode();
  await sendOtpSafely(normalizedEmail, purpose, code);

  return {
    email: normalizedEmail,
    purpose,
    expiresInSeconds: OTP_TTL_SECONDS,
    message: "Đã gửi lại mã OTP thành công (hiệu lực 5 phút)",
  };
};

export const loginUser = async (email: string, password: string) => {
  const normalizedEmail = validateEmail(email);
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: { profile: true },
  });

  if (!user) {
    throw new Error("Email hoặc mật khẩu không chính xác");
  }
  if (user.status === "LOCKED") {
    throw createAccountLockedError();
  }
  validatePassword(password);
  if (!user.passwordHash) {
    throw new Error("Email hoặc mật khẩu không chính xác");
  }

  await checkLoginLock(normalizedEmail);
  const passwordMatched = await verifyPassword(password, user.passwordHash);
  if (!passwordMatched) {
    const attempt = await recordFailedLogin(normalizedEmail);
    if (attempt.retryAfterSeconds > 0) {
      throw createLoginLockedError(attempt.retryAfterSeconds);
    }
    throw createInvalidPasswordError(attempt.attemptsRemaining);
  }

  await clearLoginAttempts(normalizedEmail);

  if (!user.isVerified) {
    const code = generateOtpCode();
    await sendOtpSafely(normalizedEmail, "REGISTER", code);
    return {
      requires2FA: false,
      requiresVerification: true,
      email: normalizedEmail,
      message: "Tài khoản chưa xác thực. Đã gửi mã OTP kích hoạt về email",
    };
  }

  if (user.twoFactorEnabled) {
    const code = generateOtpCode();
    await sendOtpSafely(normalizedEmail, "2FA", code);
    return {
      requires2FA: true,
      email: normalizedEmail,
      message: "Đã gửi mã OTP xác thực đăng nhập về email",
    };
  }

  const accessToken = signAccessToken(user.id, user.email!, user.role);
  return {
    requires2FA: false,
    accessToken,
    user: toPublicUser(user),
  };
};

export const requestForgotPasswordOtp = async (email: string) => {
  const normalizedEmail = validateEmail(email);
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user) {
    throw new Error("Không tìm thấy tài khoản với email này");
  }
  if (user.status === "LOCKED") {
    throw new Error("Tài khoản của bạn đã bị khóa");
  }

  const code = generateOtpCode();
  await sendOtpSafely(normalizedEmail, "FORGOT_PASSWORD", code);

  return {
    email: normalizedEmail,
    expiresInSeconds: OTP_TTL_SECONDS,
    message: "Đã gửi mã OTP khôi phục mật khẩu về email (hiệu lực 5 phút)",
  };
};

export const verifyForgotPasswordOtp = async (email: string, code: string) => {
  const normalizedEmail = validateEmail(email);
  const isValid = await verifyAndConsumeOtp(
    normalizedEmail,
    "FORGOT_PASSWORD",
    code,
  );
  if (!isValid) {
    throw new Error("Mã OTP không chính xác hoặc đã hết hạn");
  }

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });
  if (!user) {
    throw new Error("Không tìm thấy tài khoản");
  }
  if (user.status === "LOCKED") {
    throw new Error("Tài khoản của bạn đã bị khóa");
  }

  const resetToken = signResetToken(user.id, user.email!);
  return {
    resetToken,
    message: "Xác thực OTP thành công. Vui lòng nhập mật khẩu mới",
  };
};

export const resetPasswordWithToken = async (
  resetToken: string,
  newPassword: string,
) => {
  validatePassword(newPassword, "Mật khẩu mới");

  const payload = jwt.verify(resetToken, getJwtSecret()) as {
    userId: string;
    email: string;
    purpose?: string;
  };

  if (payload.purpose !== "FORGOT_PASSWORD" || !payload.userId) {
    throw new Error("Token đặt lại mật khẩu không hợp lệ");
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
  });
  if (!user) {
    throw new Error("Không tìm thấy tài khoản");
  }
  if (user.status === "LOCKED") {
    throw new Error("Tài khoản của bạn đã bị khóa");
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: payload.userId },
    data: { passwordHash },
  });
  if (user.email) {
    await clearLoginAttempts(user.email);
  }

  return { message: "Đặt lại mật khẩu thành công" };
};

export const requestChangePasswordOtp = async (userId: string) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.email) {
    throw new Error("Không tìm thấy tài khoản hoặc email để gửi OTP");
  }
  if (user.status === "LOCKED") {
    throw new Error("Tài khoản của bạn đã bị khóa");
  }

  const code = generateOtpCode();
  await sendOtpSafely(user.email, "CHANGE_PASSWORD", code);

  return {
    email: user.email,
    expiresInSeconds: OTP_TTL_SECONDS,
    message: "Đã gửi mã OTP xác nhận đổi mật khẩu về email hiện tại",
  };
};

export const confirmChangePassword = async (
  userId: string,
  code: string,
  newPassword: string,
) => {
  validatePassword(newPassword, "Mật khẩu mới");

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.email) {
    throw new Error("Không tìm thấy tài khoản");
  }
  if (user.status === "LOCKED") {
    throw new Error("Tài khoản của bạn đã bị khóa");
  }

  const isValid = await verifyAndConsumeOtp(
    user.email,
    "CHANGE_PASSWORD",
    code,
  );
  if (!isValid) {
    throw new Error("Mã OTP không chính xác hoặc đã hết hạn");
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash },
  });
  await clearLoginAttempts(user.email);

  return { message: "Đổi mật khẩu thành công" };
};

export const requestChangeEmailOtp = async (
  userId: string,
  newEmail: string,
) => {
  const normalizedNewEmail = validateEmail(newEmail);

  const currentUser = await prisma.user.findUnique({ where: { id: userId } });
  if (!currentUser) {
    throw new Error("Không tìm thấy tài khoản");
  }
  if (currentUser.status === "LOCKED") {
    throw new Error("Tài khoản của bạn đã bị khóa");
  }
  if (currentUser.email?.toLowerCase() === normalizedNewEmail) {
    throw new Error("Email mới đang trùng với email hiện tại");
  }

  const existed = await prisma.user.findUnique({
    where: { email: normalizedNewEmail },
  });
  if (existed) {
    throw new Error("Email này đã được sử dụng bởi tài khoản khác");
  }

  const code = generateOtpCode();
  await sendOtpSafely(normalizedNewEmail, "CHANGE_EMAIL", code);

  return {
    newEmail: normalizedNewEmail,
    expiresInSeconds: OTP_TTL_SECONDS,
    message: "Đã gửi mã OTP xác nhận tới địa chỉ email mới (hiệu lực 5 phút)",
  };
};

export const confirmChangeEmail = async (
  userId: string,
  newEmail: string,
  code: string,
) => {
  const normalizedNewEmail = validateEmail(newEmail);

  const currentUser = await prisma.user.findUnique({ where: { id: userId } });
  if (!currentUser) {
    throw new Error("Không tìm thấy tài khoản");
  }
  if (currentUser.status === "LOCKED") {
    throw new Error("Tài khoản của bạn đã bị khóa");
  }

  const isValid = await verifyAndConsumeOtp(
    normalizedNewEmail,
    "CHANGE_EMAIL",
    code,
  );
  if (!isValid) {
    throw new Error("Mã OTP không chính xác hoặc đã hết hạn");
  }

  const existed = await prisma.user.findUnique({
    where: { email: normalizedNewEmail },
  });
  if (existed && existed.id !== userId) {
    throw new Error("Email này đã được sử dụng bởi tài khoản khác");
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { email: normalizedNewEmail, isVerified: true },
    include: { profile: true },
  });

  return {
    email: updated.email,
    user: toPublicUser(updated),
    message: "Cập nhật email thành công",
  };
};

const verifyGoogleToken = async (
  idToken: string,
): Promise<VerifiedSocialProfile> => {
  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience:
      ALLOWED_GOOGLE_AUDIENCES.length > 0
        ? ALLOWED_GOOGLE_AUDIENCES
        : undefined,
  });

  const payload = ticket.getPayload();
  if (!payload || !payload.sub) {
    throw new Error("Token Google không hợp lệ");
  }

  return {
    provider: "google",
    providerId: payload.sub,
    email: payload.email ? normalizeEmail(payload.email) : null,
    emailVerified: Boolean(payload.email_verified),
    fullName: payload.name?.trim() || null,
    avatarUrl: payload.picture || null,
  };
};

export const upsertSocialUser = async (profile: VerifiedSocialProfile) => {
  const resolvedEmail =
    profile.email ??
    `${profile.provider}_${profile.providerId}@oauth.frfs.local`;
  const resolvedFullName = profile.fullName || "Người dùng FRFS";

  return prisma.$transaction(async (tx) => {
    const existingSocial = await tx.socialAccount.findUnique({
      where: {
        provider_providerId: {
          provider: profile.provider,
          providerId: profile.providerId,
        },
      },
      include: {
        user: { include: { profile: true } },
      },
    });

    if (existingSocial?.user) {
      if (existingSocial.user.status === "LOCKED") {
        throw new Error("Tài khoản của bạn đã bị khóa");
      }

      if (profile.avatarUrl && !existingSocial.user.profile?.avatarUrl) {
        await tx.userProfile.upsert({
          where: { userId: existingSocial.user.id },
          update: { avatarUrl: profile.avatarUrl },
          create: {
            userId: existingSocial.user.id,
            fullName: resolvedFullName,
            avatarUrl: profile.avatarUrl,
          },
        });
      }

      return tx.user.findUniqueOrThrow({
        where: { id: existingSocial.user.id },
        include: { profile: true },
      });
    }

    let user =
      profile.email && profile.emailVerified
        ? await tx.user.findUnique({
            where: { email: profile.email },
            include: { profile: true },
          })
        : null;

    if (user && user.status === "LOCKED") {
      throw new Error("Tài khoản của bạn đã bị khóa");
    }

    if (!user) {
      user = await tx.user.create({
        data: {
          email: resolvedEmail,
          passwordHash: null,
          isVerified: profile.emailVerified,
          status: "ACTIVE",
          profile: {
            create: {
              fullName: resolvedFullName,
              avatarUrl: profile.avatarUrl,
            },
          },
        },
        include: { profile: true },
      });
    } else if (!user.profile) {
      await tx.userProfile.create({
        data: {
          userId: user.id,
          fullName: resolvedFullName,
          avatarUrl: profile.avatarUrl,
        },
      });
    }

    await tx.socialAccount.create({
      data: {
        userId: user.id,
        provider: profile.provider,
        providerId: profile.providerId,
      },
    });

    return tx.user.findUniqueOrThrow({
      where: { id: user.id },
      include: { profile: true },
    });
  });
};

export type GoogleAuthMode = "login" | "register";

export const GOOGLE_NOT_REGISTERED = "GOOGLE_NOT_REGISTERED";

// Tài khoản Google được coi là đã đăng ký nếu đã liên kết Google,
// hoặc đã có user cùng email (đăng ký thường) — khi đó sẽ tự liên kết.
const isSocialProfileRegistered = async (profile: VerifiedSocialProfile) => {
  const social = await prisma.socialAccount.findUnique({
    where: {
      provider_providerId: {
        provider: profile.provider,
        providerId: profile.providerId,
      },
    },
    select: { id: true },
  });
  if (social) return true;

  if (profile.email && profile.emailVerified) {
    const user = await prisma.user.findUnique({
      where: { email: profile.email },
      select: { id: true },
    });
    if (user) return true;
  }
  return false;
};

export const loginWithGoogle = async (
  idToken: string,
  mode: GoogleAuthMode = "register",
) => {
  if (!idToken?.trim()) {
    throw new Error("Thiếu Google idToken");
  }
  const profile = await verifyGoogleToken(idToken.trim());

  if (mode === "login" && !(await isSocialProfileRegistered(profile))) {
    const error = new Error(
      "Tài khoản Google này chưa được đăng ký. Vui lòng đăng ký trước.",
    ) as Error & { code?: string };
    error.code = GOOGLE_NOT_REGISTERED;
    throw error;
  }

  const user = await upsertSocialUser(profile);
  const accessToken = signAccessToken(user.id, user.email, user.role);

  return {
    requires2FA: false,
    accessToken,
    user: toPublicUser(user),
  };
};
