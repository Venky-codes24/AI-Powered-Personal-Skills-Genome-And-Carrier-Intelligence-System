import { Op } from "sequelize";
import { env } from "../config/env.js";
import { PasswordResetToken, StudentProfile, User } from "../models/index.js";
import { sendPasswordResetEmail } from "../services/mailer.js";
import {
  createAccessToken,
  generatePasswordResetToken,
  hashPassword,
  hashResetToken,
  verifyPassword,
} from "../services/security.js";

function serializeUser(user) {
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    role: user.role,
    is_active: Boolean(user.is_active),
    created_at: user.created_at,
  };
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function maskEmail(email) {
  const [local, domain] = email.split("@");
  if (!local || !domain) return null;
  const maskedLocal =
    local.length <= 2
      ? `${local[0]}${"*".repeat(Math.max(1, local.length - 1))}`
      : `${local.slice(0, 2)}${"*".repeat(Math.min(5, local.length - 2))}`;
  return `${maskedLocal}@${domain}`;
}

export async function registerStudent(req, res, next) {
  try {
    const { full_name, email, password, college_name, department, graduation_year } = req.body || {};
    const cleanName = typeof full_name === "string" ? full_name.trim() : "";
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

    if (cleanName.length < 2 || cleanName.length > 150) {
      return res.status(422).json({ detail: "full_name must be between 2 and 150 characters." });
    }
    if (!isValidEmail(normalizedEmail)) {
      return res.status(422).json({ detail: "Please provide a valid email address." });
    }
    if (typeof password !== "string" || password.length < 8 || password.length > 72) {
      return res.status(422).json({ detail: "password must be between 8 and 72 characters." });
    }

    const existing = await User.findOne({ where: { email: normalizedEmail } });
    if (existing) {
      return res.status(409).json({ detail: "An account with this email already exists." });
    }

    const passwordHash = await hashPassword(password);
    const now = new Date();
    const user = await User.create({
      email: normalizedEmail,
      password_hash: passwordHash,
      full_name: cleanName,
      role: "student",
      is_active: true,
      created_at: now,
      updated_at: now,
    });

    await StudentProfile.create({
      user_id: user.id,
      college_name: college_name || null,
      department: department || null,
      graduation_year: graduation_year ? Number(graduation_year) : null,
      career_interests: [],
      preferred_roles: [],
      created_at: now,
      updated_at: now,
    });

    const token = createAccessToken(user.id, user.role);
    return res.status(201).json({
      access_token: token,
      token_type: "bearer",
      expires_in_minutes: env.ACCESS_TOKEN_EXPIRE_MINUTES,
      user: serializeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!isValidEmail(normalizedEmail) || typeof password !== "string" || !password.length) {
      return res.status(422).json({ detail: "Valid email and password are required." });
    }

    const user = await User.findOne({ where: { email: normalizedEmail } });
    const valid = user ? await verifyPassword(password, user.password_hash) : false;
    if (!user || !valid) {
      return res.status(401).json({ detail: "Invalid email or password." });
    }
    if (!user.is_active) {
      return res
        .status(403)
        .json({ detail: "This account is deactivated. Contact an administrator." });
    }

    const token = createAccessToken(user.id, user.role);
    return res.json({
      access_token: token,
      token_type: "bearer",
      expires_in_minutes: env.ACCESS_TOKEN_EXPIRE_MINUTES,
      user: serializeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

export function getMe(req, res) {
  return res.json(serializeUser(req.user));
}

async function validateResetTokenRecord(rawToken) {
  const cleaned = typeof rawToken === "string" ? rawToken.trim() : "";
  if (cleaned.length < 16) {
    return { error: "Invalid password reset link or token. Please request a new reset." };
  }

  const tokenHash = hashResetToken(cleaned);
  const record = await PasswordResetToken.findOne({ where: { token_hash: tokenHash } });
  if (!record) {
    return { error: "Invalid password reset link or token. Please request a new reset." };
  }
  if (record.used_at !== null && record.used_at !== undefined) {
    return {
      error: "This password reset token has already been used. Please request a new reset.",
    };
  }
  if (new Date(record.expires_at).getTime() <= Date.now()) {
    return { error: "This password reset token has expired. Please request a new reset." };
  }

  const user = await User.findByPk(record.user_id);
  if (!user || !user.is_active) {
    return { error: "This account is unavailable or deactivated. Contact an administrator." };
  }

  return { record, user };
}

export async function forgotPassword(req, res, next) {
  try {
    const normalizedEmail =
      typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (!isValidEmail(normalizedEmail)) {
      return res.status(422).json({ detail: "Please provide a valid email address." });
    }

    const expiresMinutes = env.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES;
    const genericMessage =
      "If an account with that email exists, password reset instructions have been prepared.";

    const user = await User.findOne({ where: { email: normalizedEmail } });
    if (!user || !user.is_active) {
      return res.json({
        message: genericMessage,
        expires_in_minutes: expiresMinutes,
        email_sent: false,
        dev_reset_token: null,
        dev_reset_url: null,
      });
    }

    const now = new Date();
    await PasswordResetToken.update(
      { used_at: now },
      { where: { user_id: user.id, used_at: { [Op.is]: null } } }
    );

    const rawToken = generatePasswordResetToken();
    await PasswordResetToken.create({
      user_id: user.id,
      token_hash: hashResetToken(rawToken),
      expires_at: new Date(now.getTime() + expiresMinutes * 60 * 1000),
      created_at: now,
    });

    const resetUrl = `${env.FRONTEND_URL.replace(/\/$/, "")}/reset-password?token=${rawToken}`;
    const emailSent = await sendPasswordResetEmail({
      recipientEmail: user.email,
      fullName: user.full_name,
      resetUrl,
      expiresMinutes,
    });

    const isDevPreview = env.NODE_ENV === "development" && !emailSent;
    return res.json({
      message: genericMessage,
      expires_in_minutes: expiresMinutes,
      email_sent: emailSent,
      dev_reset_token: isDevPreview ? rawToken : null,
      dev_reset_url: isDevPreview ? resetUrl : null,
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyResetToken(req, res, next) {
  try {
    const token = typeof req.query?.token === "string" ? req.query.token : "";
    if (token.trim().length < 16) {
      return res.status(422).json({ detail: "Reset token must be at least 16 characters." });
    }

    const { error, user } = await validateResetTokenRecord(token);
    if (error) {
      return res.json({ valid: false, masked_email: null, message: error });
    }

    return res.json({
      valid: true,
      masked_email: maskEmail(user.email),
      message: "Reset token verified. Enter your new password below.",
    });
  } catch (err) {
    return next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const { token, new_password } = req.body || {};
    if (typeof token !== "string" || token.trim().length < 16) {
      return res.status(422).json({ detail: "Invalid reset token." });
    }
    if (typeof new_password !== "string" || new_password.length < 8 || new_password.length > 72) {
      return res
        .status(422)
        .json({ detail: "new_password must be between 8 and 72 characters." });
    }

    const { error, record, user } = await validateResetTokenRecord(token);
    if (error) {
      return res.status(400).json({ detail: error });
    }

    user.password_hash = await hashPassword(new_password);
    user.updated_at = new Date();
    await user.save();

    record.used_at = new Date();
    await record.save();

    return res.json({
      message:
        "Your password has been reset successfully. You can now sign in with your new password.",
    });
  } catch (err) {
    return next(err);
  }
}
