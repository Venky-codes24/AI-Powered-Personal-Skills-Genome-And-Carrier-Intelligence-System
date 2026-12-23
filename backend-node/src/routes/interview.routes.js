import { Router } from "express";
import {
  getInterviewSession,
  getInterviewTopics,
  startInterviewSession,
  submitInterviewAnswer,
} from "../controllers/interview.controller.js";
import { attachStudentProfile, authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate, attachStudentProfile);

router.get("/topics", getInterviewTopics);
router.post("/sessions/start", startInterviewSession);
router.get("/sessions/:sessionId", getInterviewSession);
router.post("/sessions/:sessionId/answer", submitInterviewAnswer);

export default router;
