import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env.js";
import { testDatabaseConnection } from "./config/database.js";
import { apiRateLimiter } from "./middleware/rateLimit.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { checkAiEngineHealth } from "./services/aiClient.js";
import authRoutes from "./routes/auth.routes.js";
import studentsRoutes from "./routes/students.routes.js";
import resumesRoutes from "./routes/resumes.routes.js";
import githubRoutes from "./routes/github.routes.js";
import skillsRoutes from "./routes/skills.routes.js";
import assessmentsRoutes from "./routes/assessments.routes.js";
import genomeRoutes from "./routes/genome.routes.js";
import careersRoutes from "./routes/careers.routes.js";
import roadmapRoutes from "./routes/roadmap.routes.js";
import interviewRoutes from "./routes/interview.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import placementRoutes from "./routes/placement.routes.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGINS,
      credentials: true,
    })
  );
  app.use(express.json({ limit: "2mb" }));
  app.use(apiRateLimiter);

  app.get("/health", async (_req, res) => {
    const [dbStatus, aiStatus] = await Promise.all([
      testDatabaseConnection(),
      checkAiEngineHealth(),
    ]);
    res.json({
      status: "ok",
      backend: "nodejs-express",
      database: dbStatus,
      ai_engine: aiStatus,
      dialect: env.DB_DIALECT,
      environment: env.NODE_ENV,
    });
  });

  const api = express.Router();
  api.use("/auth", authRoutes);
  api.use("/students", studentsRoutes);
  api.use("/resumes", resumesRoutes);
  api.use("/github", githubRoutes);
  api.use("/skills", skillsRoutes);
  api.use("/assessments", assessmentsRoutes);
  api.use("/", genomeRoutes);
  api.use("/careers", careersRoutes);
  api.use("/roadmap", roadmapRoutes);
  api.use("/interview", interviewRoutes);
  api.use("/admin", adminRoutes);
  api.use("/placement", placementRoutes);

  app.use(env.API_V1_PREFIX, api);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
