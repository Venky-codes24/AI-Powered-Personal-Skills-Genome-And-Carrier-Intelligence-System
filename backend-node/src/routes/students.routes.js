import { Router } from "express";
import {
  addAcademic,
  addCertification,
  addInternship,
  addOrUpdateSkill,
  addProject,
  deleteMySkill,
  getMyProfile,
  getStudentDashboard,
  updateMyProfile,
} from "../controllers/students.controller.js";
import { attachStudentProfile, authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate, attachStudentProfile);

router.get("/me/profile", getMyProfile);
router.put("/me/profile", updateMyProfile);
router.post("/me/skills", addOrUpdateSkill);
router.delete("/me/skills/:studentSkillId", deleteMySkill);
router.post("/me/academics", addAcademic);
router.post("/me/projects", addProject);
router.post("/me/internships", addInternship);
router.post("/me/certifications", addCertification);
router.get("/me/dashboard", getStudentDashboard);

export default router;
