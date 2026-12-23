import nodemailer from "nodemailer";
import { env } from "../config/env.js";

export async function sendPasswordResetEmail({
  recipientEmail,
  fullName,
  resetUrl,
  expiresMinutes,
}) {
  if (!env.SMTP_HOST.trim()) {
    return false;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      requireTLS: env.SMTP_USE_TLS,
      auth:
        env.SMTP_USER && env.SMTP_PASSWORD
          ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD }
          : undefined,
    });

    await transporter.sendMail({
      from: env.SMTP_FROM_EMAIL,
      to: recipientEmail,
      subject: "Personal Skill Genome & Career Intelligence System — Password Reset Request",
      text:
        `Hello ${fullName},\n\n` +
        "We received a request to reset your password for SkillGenome AI.\n\n" +
        `Open the link below to choose a new password (valid for ${expiresMinutes} minutes):\n` +
        `${resetUrl}\n\n` +
        "If you did not request a password reset, you can safely ignore this email.\n",
    });
    return true;
  } catch (err) {
    console.warn(`Failed to send password reset email to ${recipientEmail}:`, err.message);
    return false;
  }
}
