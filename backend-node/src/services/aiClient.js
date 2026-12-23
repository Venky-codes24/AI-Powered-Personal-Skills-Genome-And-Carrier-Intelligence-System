import axios from "axios";
import { env } from "../config/env.js";

export const aiClient = axios.create({
  baseURL: env.AI_ENGINE_URL,
  timeout: 30000,
  headers: {
    "X-AI-Engine-Key": env.AI_ENGINE_SECRET,
  },
});

export async function checkAiEngineHealth() {
  try {
    const { data } = await aiClient.get("/health", { timeout: 3000 });
    return data?.status === "ok" ? "connected" : "degraded";
  } catch {
    return "disconnected";
  }
}
