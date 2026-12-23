import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..", "..");

dotenv.config({ path: path.join(ROOT_DIR, ".env") });

export const env = {
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: Number(process.env.PORT || 8000),
  API_V1_PREFIX: process.env.API_V1_PREFIX || "/api/v1",

  DB_DIALECT: process.env.DB_DIALECT || "sqlite",
  SQLITE_STORAGE:
    process.env.SQLITE_STORAGE === ":memory:"
      ? ":memory:"
      : path.resolve(
          ROOT_DIR,
          process.env.SQLITE_STORAGE || "../backend/skill_genome_dev.db"
        ),
  DB_HOST: process.env.DB_HOST || "localhost",
  DB_PORT: Number(process.env.DB_PORT || 3306),
  DB_NAME: process.env.DB_NAME || "skill_genome_db",
  DB_USER: process.env.DB_USER || "root",
  DB_PASSWORD: process.env.DB_PASSWORD || "",

  SECRET_KEY:
    process.env.SECRET_KEY || "local-dev-secret-key-change-before-production-deployment-2026",
  ACCESS_TOKEN_EXPIRE_MINUTES: Number(process.env.ACCESS_TOKEN_EXPIRE_MINUTES || 120),
  PASSWORD_RESET_TOKEN_EXPIRE_MINUTES: Number(
    process.env.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES || 15
  ),

  FRONTEND_URL: process.env.FRONTEND_URL || "http://localhost:5173",
  CORS_ORIGINS: (
    process.env.BACKEND_CORS_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173"
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),

  AI_ENGINE_URL: (process.env.AI_ENGINE_URL || "http://127.0.0.1:8001").replace(/\/$/, ""),
  AI_ENGINE_SECRET: process.env.AI_ENGINE_SECRET || "dev-ai-engine-shared-secret-2026",

  UPLOAD_DIR: path.resolve(ROOT_DIR, process.env.UPLOAD_DIR || "../backend/uploads/resumes"),
  MAX_RESUME_SIZE_MB: Number(process.env.MAX_RESUME_SIZE_MB || 5),

  SMTP_HOST: process.env.SMTP_HOST || "",
  SMTP_PORT: Number(process.env.SMTP_PORT || 587),
  SMTP_USER: process.env.SMTP_USER || "",
  SMTP_PASSWORD: process.env.SMTP_PASSWORD || "",
  SMTP_FROM_EMAIL: process.env.SMTP_FROM_EMAIL || "noreply@skillgenome.edu",
  SMTP_USE_TLS: String(process.env.SMTP_USE_TLS || "true").toLowerCase() === "true",
};
