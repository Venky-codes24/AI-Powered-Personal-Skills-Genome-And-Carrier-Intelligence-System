import { Router } from "express";
import { connectGitHub, getMyGitHub } from "../controllers/github.controller.js";
import { attachStudentProfile, authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate, attachStudentProfile);

router.post("/connect", connectGitHub);
router.get("/me", getMyGitHub);

export default router;
