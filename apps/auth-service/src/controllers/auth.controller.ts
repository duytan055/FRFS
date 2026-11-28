import { Request, Response } from "express";
import * as authService from "../services/auth.service";

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password, fullName } = req.body;
    if (!email || !password || !fullName) {
      res.status(400).json({
        success: false,
        message: "Vui lòng nhập đầy đủ email, password, fullName",
      });
      return;
    }
    const result = await authService.registerUser(email, password, fullName);
    res.status(201).json({
      success: true,
      message: "Đăng ký thành công. Vui lòng nhập mã OTP gửi về email",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const verifyOtp = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, code, purpose } = req.body;
    if (!email || !code) {
      res
        .status(400)
        .json({ success: false, message: "Vui lòng nhập email và mã OTP" });
      return;
    }
    const result = await authService.verifyOtpAndActivate(
      email,
      code,
      purpose || "REGISTER",
    );
    res.status(200).json({
      success: true,
      message: "Xác thực thành công",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const resendOtp = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, purpose } = req.body;
    if (!email) {
      res.status(400).json({
        success: false,
        message: "Vui lòng cung cấp email để gửi lại mã OTP",
      });
      return;
    }
    const resolvedPurpose = purpose === "2FA" ? "2FA" : "REGISTER";
    const result = await authService.resendOtp(email, resolvedPurpose);
    res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res
        .status(400)
        .json({ success: false, message: "Vui lòng nhập email và mật khẩu" });
      return;
    }
    const result = await authService.loginUser(email, password);
    res.status(200).json({
      success: true,
      message: result.requires2FA ? result.message : "Đăng nhập thành công",
      data: result,
    });
  } catch (error: any) {
    res.status(401).json({ success: false, message: error.message });
  }
};
