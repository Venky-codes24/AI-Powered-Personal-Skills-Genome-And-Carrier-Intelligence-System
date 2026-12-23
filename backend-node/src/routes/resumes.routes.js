import { Router } from "express";
import {
  downloadResumeReport,
  getLatestResume,
  uploadAndAnalyzeResume,
} from "../controllers/resumes.controller.js";
import { attachStudentProfile, authenticate } from "../middleware/auth.js";
import { resumeUpload } from "../middleware/upload.js";

const router = Router();

router.use(authenticate, attachStudentProfile);

router.post("/upload", resumeUpload.single("file"), uploadAndAnalyzeResume);
router.get("/latest", getLatestResume);
router.get("/:resumeId/report", downloadResumeReport);

export default router;
