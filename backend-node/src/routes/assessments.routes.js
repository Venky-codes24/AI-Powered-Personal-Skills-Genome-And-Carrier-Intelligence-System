import { Router } from "express";
import {
  generateDynamicAssessment,
  getAssessmentDetail,
  listAssessments,
  submitAssessment,
} from "../controllers/assessments.controller.js";
import { attachStudentProfile, authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate, attachStudentProfile);

router.get("/", listAssessments);
router.post("/generate", generateDynamicAssessment);
router.get("/:assessmentId", getAssessmentDetail);
router.post("/:assessmentId/submit", submitAssessment);

export default router;
