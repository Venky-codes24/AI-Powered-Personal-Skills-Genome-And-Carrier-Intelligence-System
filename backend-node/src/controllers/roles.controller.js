import { JobRole, toNum } from "../models/index.js";

export async function listJobRoles(_req, res, next) {
  try {
    const roles = await JobRole.findAll({
      where: { is_active: true },
      order: [["avg_demand_index", "DESC"]],
    });

    return res.json(
      roles.map((r) => ({
        id: r.id,
        title: r.title,
        slug: r.slug,
        category: r.category,
        description: r.description,
        experience_level: r.experience_level,
        avg_demand_index: toNum(r.avg_demand_index),
        salary_range: r.salary_range,
      }))
    );
  } catch (err) {
    return next(err);
  }
}
