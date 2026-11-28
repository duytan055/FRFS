import { Router } from "express";
import { verifyToken } from "../middlewares/auth.middleware";
import { uploadAvatar } from "../middlewares/upload.middleware";
import * as userController from "../controllers/user.controller";

const router = Router();

router.use(verifyToken);

router.get("/me", userController.getProfile);
router.post("/me/onboarding", userController.submitOnboarding);
router.patch("/me", userController.updateProfile);
router.patch("/me/password", userController.changePassword);
router.patch("/me/2fa", userController.toggle2FA);
router.post(
  "/me/avatar",
  uploadAvatar.single("avatar"),
  userController.uploadAvatar,
);

export default router;
