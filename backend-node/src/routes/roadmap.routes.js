import { Router } from "express";
import {
  deleteRoadmap,
  generateRoadmapEndpoint,
  readMyRoadmaps,
  toggleRoadmapStep,
} from "../controllers/roadmap.controller.js";
import { attachStudentProfile, authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate, attachStudentProfile);

router.get("/me", readMyRoadmaps);
router.post("/generate", generateRoadmapEndpoint);
router.patch("/:roadmapId/steps/:stepId", toggleRoadmapStep);
router.delete("/:roadmapId", deleteRoadmap);

export default router;
