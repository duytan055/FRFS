import { Router } from "express";
import * as authController from "../controllers/auth.controller";
import { verifyToken as requireAuth } from "../middlewares/auth.middleware";

const router = Router();

router.post("/register", authController.register);
router.post("/verify-otp", authController.verifyOtp);
router.post("/login", authController.login);
router.post("/resend-otp", authController.resendOtp);

router.post("/google", authController.googleLogin);

router.post(
  "/forgot-password/request-otp",
  authController.requestForgotPasswordOtp,
);
router.post(
  "/forgot-password/verify-otp",
  authController.verifyForgotPasswordOtp,
);
router.post("/forgot-password/reset", authController.resetForgotPassword);

router.post(
  "/change-password/request-otp",
  requireAuth,
  authController.requestChangePasswordOtp,
);
router.post(
  "/change-password/confirm",
  requireAuth,
  authController.confirmChangePassword,
);

router.post(
  "/change-email/request-otp",
  requireAuth,
  authController.requestChangeEmailOtp,
);
router.post(
  "/change-email/confirm",
  requireAuth,
  authController.confirmChangeEmail,
);

export default router;
