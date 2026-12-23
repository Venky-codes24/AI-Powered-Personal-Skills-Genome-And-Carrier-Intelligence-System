import { runHiddenSkillDiscoverySync } from "../services/skillSync.js";

export async function discoverHiddenSkills(req, res, next) {
  try {
    const result = await runHiddenSkillDiscoverySync(req.studentProfile.id);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
}

export async function getDiscoveredSkills(req, res, next) {
  try {
    const result = await runHiddenSkillDiscoverySync(req.studentProfile.id);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
}
