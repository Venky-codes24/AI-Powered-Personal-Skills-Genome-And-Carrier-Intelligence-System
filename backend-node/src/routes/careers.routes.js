import { Router } from "express";
import { listJobRoles } from "../controllers/roles.controller.js";
import {
  analyzeSkillGapsEndpoint,
  getCareerRecommendations,
  getIndustryDemand,
  getSkillGaps,
  regenerateCareerRecommendations,
} from "../controllers/careers.controller.js";
import { attachStudentProfile, authenticate } from "../middleware/auth.js";

const router = Router();

router.get("/roles", listJobRoles);

router.get("/skill-gaps", authenticate, attachStudentProfile, getSkillGaps);
router.post("/skill-gaps/analyze", authenticate, attachStudentProfile, analyzeSkillGapsEndpoint);
router.get("/industry-demand", authenticate, attachStudentProfile, getIndustryDemand);
router.get("/recommendations", authenticate, attachStudentProfile, getCareerRecommendations);
router.post(
  "/recommendations/generate",
  authenticate,
  attachStudentProfile,
  regenerateCareerRecommendations
);

export default router;
