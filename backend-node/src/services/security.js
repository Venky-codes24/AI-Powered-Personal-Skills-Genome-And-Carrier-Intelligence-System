import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export async function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, 12);
}

export async function verifyPassword(plainPassword, passwordHash) {
  if (!passwordHash) return false;
  return bcrypt.compare(plainPassword, passwordHash);
}

export function createAccessToken(subject, role) {
  return jwt.sign(
    {
      sub: String(subject),
      role,
    },
    env.SECRET_KEY,
    {
      algorithm: "HS256",
      expiresIn: `${env.ACCESS_TOKEN_EXPIRE_MINUTES}m`,
    }
  );
}

export function decodeAccessToken(token) {
  try {
    const payload = jwt.verify(token, env.SECRET_KEY, { algorithms: ["HS256"] });
    if (!payload || payload.sub === undefined || payload.sub === null) return null;
    return payload;
  } catch {
    return null;
  }
}

export function generatePasswordResetToken() {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashResetToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken, "utf8").digest("hex");
}

function getAesKey() {
  return crypto.createHash("sha256").update(env.SECRET_KEY, "utf8").digest();
}

export function encryptSecret(plainText) {
  if (!plainText) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `aes256gcm:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(cipherText) {
  if (!cipherText || !cipherText.startsWith("aes256gcm:")) return null;
  try {
    const [, ivHex, tagHex, dataHex] = cipherText.split(":");
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      getAesKey(),
      Buffer.from(ivHex, "hex")
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}
