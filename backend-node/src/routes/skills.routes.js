import { Router } from "express";
import { discoverHiddenSkills, getDiscoveredSkills } from "../controllers/skills.controller.js";
import { attachStudentProfile, authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate, attachStudentProfile);

router.post("/discover", discoverHiddenSkills);
router.get("/discovered", getDiscoveredSkills);

export default router;
