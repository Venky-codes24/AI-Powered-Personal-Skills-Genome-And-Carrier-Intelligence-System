import fs from "fs";
import path from "path";
import crypto from "crypto";
import multer from "multer";
import { env } from "../config/env.js";

const ALLOWED_EXTENSIONS = new Set([".pdf", ".docx"]);
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/octet-stream",
]);

if (!fs.existsSync(env.UPLOAD_DIR)) {
  fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, env.UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const prefix = req.studentProfile ? `student_${req.studentProfile.id}` : "upload";
    const unique = crypto.randomBytes(5).toString("hex");
    cb(null, `${prefix}_${unique}${ext}`);
  },
});

export const resumeUpload = multer({
  storage,
  limits: {
    fileSize: env.MAX_RESUME_SIZE_MB * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      const err = new Error("Unsupported file format. Only PDF and DOCX files are allowed.");
      err.statusCode = 400;
      return cb(err);
    }
    if (file.mimetype && !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      const err = new Error("Unsupported MIME type for resume upload.");
      err.statusCode = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});
