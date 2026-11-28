import bcrypt from "bcryptjs";
import { prisma } from "../config/db";
import cloudinary from "../config/cloudinary";

const fallbackFullName = (email?: string) =>
  email ? email.split("@")[0] : "Người dùng mới";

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
  },
) => {
  const { phone, dob, fullName, ...profileFields } = data;

  const existingUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true },
  });
  if (!existingUser) throw new Error("Không tìm thấy người dùng");

  let parsedDob: Date | undefined;
  if (dob) {
    const d = new Date(dob);
    if (Number.isNaN(d.getTime())) {
      throw new Error("Ngày sinh (dob) không hợp lệ");
    }
    parsedDob = d;
  }

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(phone !== undefined ? { phone } : {}),
      profile: {
        upsert: {
          create: {
            fullName: fullName || fallbackFullName(existingUser.email),
            ...profileFields,
            ...(parsedDob ? { dob: parsedDob } : {}),
          },
          update: {
            ...(fullName !== undefined ? { fullName } : {}),
            ...profileFields,
            ...(parsedDob ? { dob: parsedDob } : {}),
          },
        },
      },
    },
    include: { profile: true },
  });

  return updatedUser.profile;
};

export const changePassword = async (
  userId: string,
  oldPassword: string,
  newPassword: string,
) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error("Không tìm thấy người dùng");

  const isMatch = await bcrypt.compare(oldPassword, user.passwordHash);
  if (!isMatch) throw new Error("Mật khẩu hiện tại không đúng");

  const newHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: newHash },
  });
};

export const toggleTwoFactor = async (userId: string, enabled: boolean) => {
  return prisma.user.update({
    where: { id: userId },
    data: { twoFactorEnabled: enabled },
    select: { id: true, twoFactorEnabled: true },
  });
};

export const uploadUserAvatar = async (userId: string, fileBuffer: Buffer) => {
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

  return prisma.userProfile.update({
    where: { userId },
    data: { avatarUrl: uploadResult.secure_url },
  });
};
