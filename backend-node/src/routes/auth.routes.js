import { Router } from "express";
import {
  forgotPassword,
  getMe,
  login,
  registerStudent,
  resetPassword,
  verifyResetToken,
} from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.js";
import { authRateLimiter } from "../middleware/rateLimit.js";

const router = Router();

router.post("/register", authRateLimiter, registerStudent);
router.post("/login", authRateLimiter, login);
router.get("/me", authenticate, getMe);
router.post("/forgot-password", authRateLimiter, forgotPassword);
router.get("/reset-password/verify", authRateLimiter, verifyResetToken);
router.post("/reset-password", authRateLimiter, resetPassword);

export default router;
