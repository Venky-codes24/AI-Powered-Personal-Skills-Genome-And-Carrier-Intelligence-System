import { Router } from "express";
import { listPlacementStudents } from "../controllers/placement.controller.js";
import { authenticate, requireRoles } from "../middleware/auth.js";

const router = Router();

router.get(
  "/students",
  authenticate,
  requireRoles("placement_officer", "admin"),
  listPlacementStudents
);

export default router;
