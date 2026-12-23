import { StudentProfile, User, toNum } from "../models/index.js";

export async function listPlacementStudents(_req, res, next) {
  try {
    const profiles = await StudentProfile.findAll({
      include: [
        {
          model: User,
          as: "user",
          where: { role: "student" },
          attributes: ["id", "full_name", "email", "role"],
        },
      ],
      order: [["placement_readiness_score", "DESC"]],
    });

    return res.json({
      count: profiles.length,
      students: profiles.map((p) => ({
        student_id: p.id,
        full_name: p.user.full_name,
        email: p.user.email,
        college_name: p.college_name,
        department: p.department,
        graduation_year: p.graduation_year,
        cgpa: p.cgpa !== null && p.cgpa !== undefined ? toNum(p.cgpa) : null,
        overall_genome_score: toNum(p.overall_genome_score),
        placement_readiness_score: toNum(p.placement_readiness_score),
      })),
    });
  } catch (err) {
    return next(err);
  }
}
