import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";

const skipInTest = () => env.NODE_ENV === "test";

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    detail: "Too many authentication requests. Please wait a few minutes and try again.",
  },
});

export const apiRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 240,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    detail: "Rate limit exceeded. Please slow down and try again.",
  },
});
