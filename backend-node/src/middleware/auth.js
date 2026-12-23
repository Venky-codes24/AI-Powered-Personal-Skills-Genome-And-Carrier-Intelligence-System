import { StudentProfile, User } from "../models/index.js";
import { decodeAccessToken } from "../services/security.js";

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    const [scheme, token] = authHeader.split(" ");
    if (!scheme || scheme.toLowerCase() !== "bearer" || !token) {
      return res.status(401).json({ detail: "Could not validate authentication credentials." });
    }

    const payload = decodeAccessToken(token);
    if (!payload) {
      return res.status(401).json({ detail: "Could not validate authentication credentials." });
    }

    const userId = Number(payload.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(401).json({ detail: "Could not validate authentication credentials." });
    }

    const user = await User.findByPk(userId);
    if (!user || !user.is_active) {
      return res.status(401).json({ detail: "Could not validate authentication credentials." });
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ detail: "Could not validate authentication credentials." });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res
        .status(403)
        .json({ detail: "You do not have permission to access this resource." });
    }
    return next();
  };
}

export async function attachStudentProfile(req, res, next) {
  try {
    if (!req.user) {
      return res.status(401).json({ detail: "Could not validate authentication credentials." });
    }
    if (req.user.role !== "student") {
      return res
        .status(403)
        .json({ detail: "You do not have permission to access this resource." });
    }

    let profile = await StudentProfile.findOne({ where: { user_id: req.user.id } });
    if (!profile) {
      profile = await StudentProfile.create({
        user_id: req.user.id,
        career_interests: [],
        preferred_roles: [],
      });
    }
    req.studentProfile = profile;
    return next();
  } catch (err) {
    return next(err);
  }
}
