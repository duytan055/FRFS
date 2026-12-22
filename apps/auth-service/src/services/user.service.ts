import { prisma } from "../config/db";
import cloudinary from "../config/cloudinary";
import { redis } from "../config/redis";
import {
  hashPassword,
  validatePassword,
  verifyPassword,
} from "../utils/password";

const fallbackFullName = (email?: string) =>
  email ? email.split("@")[0] : "Người dùng mới";

const normalizeGenderForDb = (gender?: string): string | undefined => {
  if (gender === undefined) return undefined;
  const trimmed = gender.trim();
  if (!trimmed) return undefined;

  const lower = trimmed.toLowerCase();
  if (["nam", "male", "m"].includes(lower)) return "male";
  if (["nữ", "nu", "female", "f"].includes(lower)) return "female";
  if (["khác", "khac", "other", "o"].includes(lower)) return "other";

  return undefined;
};

export const getMe = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      phone: true,
      isVerified: true,
      twoFactorEnabled: true,
      hasCompletedOnboarding: true,
      createdAt: true,
      profile: true,
    },
  });

  if (!user) throw new Error("Không tìm thấy người dùng");
  return user;
};

export const completeOnboarding = async (
  userId: string,
  data: {
    favoriteCategories: string[];
    tastePreferences: string[];
    preferredDistrict?: string;
  },
) => {
  const existingUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true },
  });
  if (!existingUser) throw new Error("Không tìm thấy người dùng");

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: {
      hasCompletedOnboarding: true,
      profile: {
        upsert: {
          create: {
            fullName: fallbackFullName(existingUser.email),
            favoriteCategories: data.favoriteCategories,
            tastePreferences: data.tastePreferences,
            preferredDistrict: data.preferredDistrict,
          },
          update: {
            favoriteCategories: data.favoriteCategories,
            tastePreferences: data.tastePreferences,
            preferredDistrict: data.preferredDistrict,
          },
        },
      },
    },
    include: { profile: true },
  });

  return {
    hasCompletedOnboarding: updatedUser.hasCompletedOnboarding,
    profile: updatedUser.profile,
  };
};

export const updateProfile = async (
  userId: string,
  data: {
    fullName?: string;
    nickname?: string;
    gender?: string;
    dob?: string;
    address?: string;
    phone?: string;
    email?: string;
    avatarUrl?: string;
  },
) => {
  const { phone, email, dob, fullName, nickname, gender, address, avatarUrl } =
    data;

  const existingUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true },
  });
  if (!existingUser) throw new Error("Không tìm thấy người dùng");

  let normalizedEmail: string | undefined;
  if (email !== undefined) {
    const cleaned = email.trim().toLowerCase();
    if (cleaned && cleaned !== existingUser.email.toLowerCase()) {
      const emailOwner = await prisma.user.findUnique({
        where: { email: cleaned },
        select: { id: true },
      });
      if (emailOwner && emailOwner.id !== userId) {
        throw new Error("Email này đã được sử dụng bởi tài khoản khác");
      }
      normalizedEmail = cleaned;
    }
  }

  let parsedDob: Date | undefined;
  if (dob) {
    const d = new Date(dob);
    if (Number.isNaN(d.getTime())) {
      throw new Error("Ngày sinh (dob) không hợp lệ");
    }
    parsedDob = d;
  }

  const dbGender = normalizeGenderForDb(gender);

  const profileCreateData: Record<string, any> = {
    fullName:
      fullName?.trim() ||
      fallbackFullName(normalizedEmail || existingUser.email),
  };
  const profileUpdateData: Record<string, any> = {};

  if (fullName !== undefined && fullName.trim()) {
    profileUpdateData.fullName = fullName.trim();
  }
  if (nickname !== undefined) {
    profileCreateData.nickname = nickname.trim() || null;
    profileUpdateData.nickname = nickname.trim() || null;
  }
  if (dbGender !== undefined) {
    profileCreateData.gender = dbGender;
    profileUpdateData.gender = dbGender;
  }
  if (address !== undefined) {
    profileCreateData.address = address.trim() || null;
    profileUpdateData.address = address.trim() || null;
  }
  if (avatarUrl !== undefined && avatarUrl.trim()) {
    profileCreateData.avatarUrl = avatarUrl.trim();
    profileUpdateData.avatarUrl = avatarUrl.trim();
  }
  if (parsedDob) {
    profileCreateData.dob = parsedDob;
    profileUpdateData.dob = parsedDob;
  }

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(phone !== undefined ? { phone: phone.trim() || null } : {}),
      ...(normalizedEmail ? { email: normalizedEmail } : {}),
      profile: {
        upsert: {
          create: profileCreateData as any,
          update: profileUpdateData as any,
        },
      },
    },
    select: {
      id: true,
      email: true,
      phone: true,
      isVerified: true,
      twoFactorEnabled: true,
      hasCompletedOnboarding: true,
      profile: true,
    },
  });

  return updatedUser;
};

export const changePassword = async (
  userId: string,
  oldPassword: string,
  newPassword: string,
) => {
  validatePassword(newPassword, "Mật khẩu mới");
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error("Không tìm thấy người dùng");
  if (!user.passwordHash) {
    throw new Error(
      "Tài khoản đăng nhập bằng Google chưa có mật khẩu. Vui lòng dùng chức năng Quên mật khẩu để tạo mật khẩu.",
    );
  }

  const isMatch = await verifyPassword(oldPassword, user.passwordHash);
  if (!isMatch) throw new Error("Mật khẩu hiện tại không đúng");

  const newHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: newHash },
  });
  if (user.email) {
    await redis.del(
      `auth:login:attempts:${user.email.trim().toLowerCase()}`,
      `auth:login:lock:${user.email.trim().toLowerCase()}`,
    );
  }
};

export const toggleTwoFactor = async (userId: string, enabled: boolean) => {
  return prisma.user.update({
    where: { id: userId },
    data: { twoFactorEnabled: enabled },
    select: { id: true, twoFactorEnabled: true },
  });
};

export const uploadUserAvatar = async (userId: string, fileBuffer: Buffer) => {
  const existingUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true },
  });
  if (!existingUser) throw new Error("Không tìm thấy người dùng");

  const uploadResult = await new Promise<{ secure_url: string }>(
    (resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "frfs/avatars",
          public_id: `avatar_${userId}`,
          overwrite: true,
          transformation: [
            { width: 400, height: 400, crop: "fill", gravity: "face" },
          ],
        },
        (error, result) => {
          if (error || !result)
            reject(error || new Error("Lỗi upload Cloudinary"));
          else resolve(result);
        },
      );
      stream.end(fileBuffer);
    },
  );

  return prisma.userProfile.upsert({
    where: { userId },
    create: {
      userId,
      fullName: fallbackFullName(existingUser.email),
      avatarUrl: uploadResult.secure_url,
    },
    update: {
      avatarUrl: uploadResult.secure_url,
    },
  });
};
