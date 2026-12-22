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
    const otpLocked = error?.code === "OTP_TEMPORARILY_LOCKED";
    res.status(otpLocked ? 429 : 400).json({
      success: false,
      code: error?.code,
      retryAfterSeconds: error?.retryAfterSeconds,
      message: error.message,
    });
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
    const otpLocked = error?.code === "OTP_TEMPORARILY_LOCKED";
    res.status(otpLocked ? 429 : 400).json({
      success: false,
      code: error?.code,
      attemptsRemaining: error?.attemptsRemaining,
      retryAfterSeconds: error?.retryAfterSeconds,
      message: error.message,
    });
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
    const allowedPurposes = [
      "REGISTER",
      "2FA",
      "FORGOT_PASSWORD",
      "CHANGE_PASSWORD",
      "CHANGE_EMAIL",
    ];
    const resolvedPurpose = allowedPurposes.includes(purpose)
      ? purpose
      : "REGISTER";

    const result = await authService.resendOtp(email, resolvedPurpose);
    res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (error: any) {
    const otpLocked = error?.code === "OTP_TEMPORARILY_LOCKED";
    res.status(otpLocked ? 429 : 400).json({
      success: false,
      code: error?.code,
      retryAfterSeconds: error?.retryAfterSeconds,
      message: error.message,
    });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({
        success: false,
        code: "MISSING_CREDENTIALS",
        message: "Vui lòng nhập đầy đủ thông tin đăng nhập",
      });
      return;
    }
    const result = await authService.loginUser(email, password);
    res.status(200).json({
      success: true,
      message: result.requires2FA ? result.message : "Đăng nhập thành công",
      data: result,
    });
  } catch (error: any) {
    const accountLocked =
      error?.code === "ACCOUNT_LOCKED" ||
      error?.message === "Tài khoản của bạn đã bị khóa";
    const invalidInput = error?.code === "INVALID_AUTH_INPUT";
    const loginLocked = error?.code === "LOGIN_TEMPORARILY_LOCKED";
    const otpLocked = error?.code === "OTP_TEMPORARILY_LOCKED";
    res
      .status(
        accountLocked
          ? 403
          : loginLocked || otpLocked
            ? 429
            : invalidInput
              ? 400
              : 401,
      )
      .json({
        success: false,
        code: error?.code,
        attemptsRemaining: error?.attemptsRemaining,
        retryAfterSeconds: error?.retryAfterSeconds,
        message: error.message,
      });
  }
};

export const requestForgotPasswordOtp = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { email } = req.body;
    if (!email) {
      res.status(400).json({
        success: false,
        message: "Vui lòng nhập email để nhận mã OTP",
      });
      return;
    }
    const result = await authService.requestForgotPasswordOtp(email);
    res.status(200).json({
      success: true,
      message: result?.message || "Mã OTP đã được gửi tới email của bạn",
      data: result,
    });
  } catch (error: any) {
    const otpLocked = error?.code === "OTP_TEMPORARILY_LOCKED";
    res.status(otpLocked ? 429 : 400).json({
      success: false,
      code: error?.code,
      retryAfterSeconds: error?.retryAfterSeconds,
      message: error.message,
    });
  }
};

export const verifyForgotPasswordOtp = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { email, code } = req.body;
    if (!email || !code) {
      res.status(400).json({
        success: false,
        message: "Vui lòng nhập email và mã OTP",
      });
      return;
    }
    const result = await authService.verifyForgotPasswordOtp(email, code);
    res.status(200).json({
      success: true,
      message: result?.message || "Xác thực OTP thành công",
      data: result,
    });
  } catch (error: any) {
    const otpLocked = error?.code === "OTP_TEMPORARILY_LOCKED";
    res.status(otpLocked ? 429 : 400).json({
      success: false,
      code: error?.code,
      attemptsRemaining: error?.attemptsRemaining,
      retryAfterSeconds: error?.retryAfterSeconds,
      message: error.message,
    });
  }
};

export const resetForgotPassword = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { resetToken, newPassword } = req.body;
    if (!resetToken || !newPassword) {
      res.status(400).json({
        success: false,
        message: "Thiếu resetToken hoặc mật khẩu mới",
      });
      return;
    }
    const result = await authService.resetPasswordWithToken(
      resetToken,
      newPassword,
    );
    res.status(200).json({
      success: true,
      message: result?.message || "Đặt lại mật khẩu thành công",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const requestChangePasswordOtp = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId =
      (req as any).user?.userId || (req as any).user?.id || (req as any).userId;
    if (!userId) {
      res
        .status(401)
        .json({ success: false, message: "Chưa xác thực người dùng" });
      return;
    }
    const result = await authService.requestChangePasswordOtp(userId);
    res.status(200).json({
      success: true,
      message: result?.message || "Đã gửi mã OTP tới email hiện tại",
      data: result,
    });
  } catch (error: any) {
    const otpLocked = error?.code === "OTP_TEMPORARILY_LOCKED";
    res.status(otpLocked ? 429 : 400).json({
      success: false,
      code: error?.code,
      retryAfterSeconds: error?.retryAfterSeconds,
      message: error.message,
    });
  }
};

export const confirmChangePassword = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId =
      (req as any).user?.userId || (req as any).user?.id || (req as any).userId;
    const { code, newPassword } = req.body;
    if (!userId) {
      res
        .status(401)
        .json({ success: false, message: "Chưa xác thực người dùng" });
      return;
    }
    if (!code || !newPassword) {
      res.status(400).json({
        success: false,
        message: "Vui lòng nhập mã OTP và mật khẩu mới",
      });
      return;
    }
    const result = await authService.confirmChangePassword(
      userId,
      code,
      newPassword,
    );
    res.status(200).json({
      success: true,
      message: result?.message || "Đổi mật khẩu thành công",
      data: result,
    });
  } catch (error: any) {
    const otpLocked = error?.code === "OTP_TEMPORARILY_LOCKED";
    res.status(otpLocked ? 429 : 400).json({
      success: false,
      code: error?.code,
      attemptsRemaining: error?.attemptsRemaining,
      retryAfterSeconds: error?.retryAfterSeconds,
      message: error.message,
    });
  }
};

export const requestChangeEmailOtp = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId =
      (req as any).user?.userId || (req as any).user?.id || (req as any).userId;
    const { newEmail } = req.body;
    if (!userId) {
      res
        .status(401)
        .json({ success: false, message: "Chưa xác thực người dùng" });
      return;
    }
    if (!newEmail) {
      res.status(400).json({
        success: false,
        message: "Vui lòng nhập địa chỉ email mới",
      });
      return;
    }
    const result = await authService.requestChangeEmailOtp(userId, newEmail);
    res.status(200).json({
      success: true,
      message: result?.message || "Đã gửi mã OTP tới email mới",
      data: result,
    });
  } catch (error: any) {
    const otpLocked = error?.code === "OTP_TEMPORARILY_LOCKED";
    res.status(otpLocked ? 429 : 400).json({
      success: false,
      code: error?.code,
      retryAfterSeconds: error?.retryAfterSeconds,
      message: error.message,
    });
  }
};

export const confirmChangeEmail = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId =
      (req as any).user?.userId || (req as any).user?.id || (req as any).userId;
    const { newEmail, code } = req.body;
    if (!userId) {
      res
        .status(401)
        .json({ success: false, message: "Chưa xác thực người dùng" });
      return;
    }
    if (!newEmail || !code) {
      res.status(400).json({
        success: false,
        message: "Vui lòng nhập email mới và mã OTP",
      });
      return;
    }
    const result = await authService.confirmChangeEmail(userId, newEmail, code);
    res.status(200).json({
      success: true,
      message: result?.message || "Cập nhật email thành công",
      data: result,
    });
  } catch (error: any) {
    const otpLocked = error?.code === "OTP_TEMPORARILY_LOCKED";
    res.status(otpLocked ? 429 : 400).json({
      success: false,
      code: error?.code,
      attemptsRemaining: error?.attemptsRemaining,
      retryAfterSeconds: error?.retryAfterSeconds,
      message: error.message,
    });
  }
};

export const googleLogin = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { idToken, mode } = req.body as {
      idToken?: string;
      mode?: authService.GoogleAuthMode;
    };
    if (!idToken) {
      res.status(400).json({
        success: false,
        message: "Vui lòng cung cấp Google idToken",
      });
      return;
    }
    const result = await authService.loginWithGoogle(
      idToken,
      mode === "login" ? "login" : "register",
    );
    res.status(200).json({
      success: true,
      message: "Đăng nhập Google thành công",
      data: result,
    });
  } catch (error: any) {
    const notRegistered = error?.code === authService.GOOGLE_NOT_REGISTERED;
    const accountLocked = error?.message === "Tài khoản của bạn đã bị khóa";
    res.status(notRegistered ? 404 : accountLocked ? 403 : 401).json({
      success: false,
      code: notRegistered
        ? authService.GOOGLE_NOT_REGISTERED
        : accountLocked
          ? "ACCOUNT_LOCKED"
          : undefined,
      message: error?.message || "Đăng nhập Google thất bại",
    });
  }
};
