import { Skill, StudentProfile, User, toNum } from "../models/index.js";
import { sequelize } from "../config/database.js";

export async function getAdminOverview(_req, res, next) {
  try {
    const totalStudents = await User.count({ where: { role: "student" } });
    const totalSkills = await Skill.count();
    const avgRow = await StudentProfile.findOne({
      attributes: [[sequelize.fn("AVG", sequelize.col("overall_genome_score")), "avg_score"]],
      raw: true,
    });

    const avgGenome = Math.round(toNum(avgRow?.avg_score, 0) * 100) / 100;

    return res.json({
      total_students: totalStudents,
      total_catalog_skills: totalSkills,
      average_genome_score: avgGenome,
      status: "Node.js + Express Admin RBAC active; connected to shared database.",
    });
  } catch (err) {
    return next(err);
  }
}
