import { Response } from "express";
import { AuthRequest } from "../middlewares/auth.middleware";
import * as userService from "../services/user.service";

export const getProfile = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const data = await userService.getMe(req.user!.userId);
    res.status(200).json({ success: true, data });
  } catch (error: any) {
    res.status(404).json({ success: false, message: error.message });
  }
};

export const submitOnboarding = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const { favoriteCategories, tastePreferences, preferredDistrict } =
      req.body;
    const data = await userService.completeOnboarding(req.user!.userId, {
      favoriteCategories: favoriteCategories || [],
      tastePreferences: tastePreferences || [],
      preferredDistrict,
    });
    res.status(200).json({
      success: true,
      message: "Đã lưu sở thích ẩm thực (Mầm)",
      data,
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const updateProfile = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const data = await userService.updateProfile(req.user!.userId, req.body);
    res.status(200).json({
      success: true,
      message: "Cập nhật hồ sơ thành công",
      data,
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const changePassword = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) {
      res
        .status(400)
        .json({ success: false, message: "Vui lòng nhập mật khẩu cũ và mới" });
      return;
    }
    await userService.changePassword(
      req.user!.userId,
      oldPassword,
      newPassword,
    );
    res.status(200).json({ success: true, message: "Đổi mật khẩu thành công" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const toggle2FA = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const { enabled } = req.body;
    const data = await userService.toggleTwoFactor(
      req.user!.userId,
      Boolean(enabled),
    );
    res.status(200).json({
      success: true,
      message: `Đã ${enabled ? "bật" : "tắt"} bảo mật 2 lớp (2FA)`,
      data,
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const uploadAvatar = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    if (!req.file) {
      res
        .status(400)
        .json({ success: false, message: "Vui lòng chọn file ảnh để tải lên" });
      return;
    }
    const data = await userService.uploadUserAvatar(
      req.user!.userId,
      req.file.buffer,
    );
    res.status(200).json({
      success: true,
      message: "Cập nhật ảnh đại diện thành công",
      data,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
