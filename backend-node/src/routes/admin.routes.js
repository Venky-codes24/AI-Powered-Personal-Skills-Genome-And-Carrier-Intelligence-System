import { Router } from "express";
import { getAdminOverview } from "../controllers/admin.controller.js";
import { authenticate, requireRoles } from "../middleware/auth.js";

const router = Router();

router.get("/overview", authenticate, requireRoles("admin"), getAdminOverview);

export default router;
