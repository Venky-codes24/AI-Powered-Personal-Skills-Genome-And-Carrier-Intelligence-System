import { Router } from "express";
import {
  getMySkillGenome,
  recalculateSkillGenomeEndpoint,
} from "../controllers/genome.controller.js";
import { getSkillGapsLegacy } from "../controllers/careers.controller.js";
import { attachStudentProfile, authenticate } from "../middleware/auth.js";

const router = Router();

router.get("/genome/me", authenticate, attachStudentProfile, getMySkillGenome);
router.get("/genome", authenticate, attachStudentProfile, getMySkillGenome);
router.post(
  "/genome/recalculate",
  authenticate,
  attachStudentProfile,
  recalculateSkillGenomeEndpoint
);
router.get(
  "/skill-gaps/:jobRoleId",
  authenticate,
  attachStudentProfile,
  getSkillGapsLegacy
);

export default router;
