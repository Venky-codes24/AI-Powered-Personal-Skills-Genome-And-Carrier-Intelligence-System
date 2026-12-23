import {
  CareerRecommendation,
  Certification,
  GitHubAccount,
  GitHubRepository,
  Internship,
  JobRequirement,
  JobRole,
  LearningResource,
  Project,
  Resume,
  Skill,
  SkillGap,
  StudentProfile,
  StudentSkill,
  parseJsonField,
  toNum,
} from "../models/index.js";
import { aiClient } from "../services/aiClient.js";

export async function resolveTargetRole(profile, roleIdParam = null) {
  if (roleIdParam !== null && roleIdParam !== undefined && String(roleIdParam).trim() !== "") {
    const role = await JobRole.findOne({
      where: { id: Number(roleIdParam), is_active: true },
    });
    if (!role) {
      const err = new Error("Job role not found.");
      err.statusCode = 404;
      throw err;
    }
    return role;
  }

  const activeRoles = await JobRole.findAll({
    where: { is_active: true },
    order: [["avg_demand_index", "DESC"]],
  });
  if (!activeRoles.length) {
    const err = new Error("No active job roles available in catalog.");
    err.statusCode = 404;
    throw err;
  }

  const preferred = [
    ...parseJsonField(profile.preferred_roles, []),
    ...parseJsonField(profile.career_interests, []),
  ].map((s) => String(s).toLowerCase());

  for (const pref of preferred) {
    const match = activeRoles.find(
      (r) => r.title.toLowerCase().includes(pref) || pref.includes(r.title.toLowerCase())
    );
    if (match) return match;
  }
  return activeRoles[0];
}

export function serializeRole(r) {
  return {
    id: r.id,
    title: r.title,
    slug: r.slug,
    category: r.category,
    description: r.description,
    experience_level: r.experience_level,
    avg_demand_index: toNum(r.avg_demand_index),
    salary_range: r.salary_range,
  };
}

export async function loadStudentSkillsForAi(profileId) {
  const rows = await StudentSkill.findAll({
    where: { student_id: profileId },
    include: [{ model: Skill, as: "skill" }],
  });
  return rows.map((ss) => ({
    skill_id: ss.skill_id,
    skill_name: ss.skill?.name || "Unknown",
    category: ss.skill?.category || "Software Development",
    genome_score: toNum(ss.genome_score),
    validation_status: ss.validation_status,
  }));
}

export async function loadRoleRequirementsForAi(roleId) {
  const reqs = await JobRequirement.findAll({
    where: { job_role_id: roleId },
    include: [{ model: Skill, as: "skill" }],
  });

  const out = [];
  for (const req of reqs) {
    if (!req.skill) continue;
    const resources = await LearningResource.findAll({
      where: { skill_id: req.skill_id },
      limit: 3,
    });
    out.push({
      skill_id: req.skill_id,
      skill_name: req.skill.name,
      category: req.skill.category,
      importance: req.importance,
      minimum_proficiency: req.minimum_proficiency,
      weight: toNum(req.weight, 1.0),
      recommended_resources: resources.map((res) => ({
        id: res.id,
        title: res.title,
        resource_type: res.resource_type,
        provider: res.provider,
        url: res.url,
        difficulty: res.difficulty,
        estimated_hours: res.estimated_hours,
        is_free: Boolean(res.is_free),
      })),
    });
  }
  return out;
}

export async function runAndPersistSkillGaps(profile, role) {
  const [studentSkills, requirements] = await Promise.all([
    loadStudentSkillsForAi(profile.id),
    loadRoleRequirementsForAi(role.id),
  ]);

  const { data: gapReport } = await aiClient.post("/ai/careers/skill-gaps", {
    student_skills: studentSkills,
    role: serializeRole(role),
    requirements,
  });

  const now = new Date();
  for (const g of gapReport.gaps || []) {
    if (!g.skill_id) continue;
    const existing = await SkillGap.findOne({
      where: { student_id: profile.id, job_role_id: role.id, skill_id: g.skill_id },
    });
    if (existing) {
      existing.gap_status = g.gap_status;
      existing.current_score = g.current_score;
      existing.required_score = g.required_score;
      existing.priority = g.priority;
      existing.actionable_suggestion = g.actionable_suggestion;
      existing.analyzed_at = now;
      await existing.save();
    } else {
      await SkillGap.create({
        student_id: profile.id,
        job_role_id: role.id,
        skill_id: g.skill_id,
        gap_status: g.gap_status,
        current_score: g.current_score,
        required_score: g.required_score,
        priority: g.priority,
        actionable_suggestion: g.actionable_suggestion,
        analyzed_at: now,
      });
    }
  }

  return gapReport;
}

export async function getSkillGaps(req, res, next) {
  try {
    const role = await resolveTargetRole(req.studentProfile, req.query?.role_id ?? null);
    const report = await runAndPersistSkillGaps(req.studentProfile, role);
    return res.json(report);
  } catch (err) {
    return next(err);
  }
}

export async function analyzeSkillGapsEndpoint(req, res, next) {
  try {
    const role = await resolveTargetRole(req.studentProfile, req.query?.role_id ?? null);
    const report = await runAndPersistSkillGaps(req.studentProfile, role);
    return res.json(report);
  } catch (err) {
    return next(err);
  }
}

export async function getSkillGapsLegacy(req, res, next) {
  try {
    const role = await resolveTargetRole(req.studentProfile, req.params.jobRoleId);
    const report = await runAndPersistSkillGaps(req.studentProfile, role);
    return res.json(report);
  } catch (err) {
    return next(err);
  }
}

export async function getIndustryDemand(req, res, next) {
  try {
    const [studentSkills, catalogSkills, roles] = await Promise.all([
      loadStudentSkillsForAi(req.studentProfile.id),
      Skill.findAll(),
      JobRole.findAll({ where: { is_active: true } }),
    ]);

    const rolesWithRequirements = await Promise.all(
      roles.map(async (r) => ({
        role: serializeRole(r),
        requirements: await loadRoleRequirementsForAi(r.id),
      }))
    );

    const { data } = await aiClient.post("/ai/careers/industry-demand", {
      student_skills: studentSkills,
      catalog_skills: catalogSkills.map((s) => ({
        id: s.id,
        name: s.name,
        category: s.category,
        industry_relevance_score: toNum(s.industry_relevance_score, 50),
      })),
      roles_with_requirements: rolesWithRequirements,
    });

    return res.json(data);
  } catch (err) {
    return next(err);
  }
}

async function buildStudentCorpus(profile) {
  const [skills, projects, internships, certs, latestResume, ghAccount] = await Promise.all([
    loadStudentSkillsForAi(profile.id),
    Project.findAll({ where: { student_id: profile.id } }),
    Internship.findAll({ where: { student_id: profile.id } }),
    Certification.findAll({ where: { student_id: profile.id } }),
    Resume.findOne({ where: { student_id: profile.id }, order: [["uploaded_at", "DESC"]] }),
    GitHubAccount.findOne({
      where: { student_id: profile.id },
      include: [{ model: GitHubRepository, as: "repositories" }],
    }),
  ]);

  const parts = [
    profile.headline || "",
    profile.bio || "",
    parseJsonField(profile.career_interests, []).join(" "),
    skills.map((s) => s.skill_name).join(" "),
  ];
  const sources = [];
  if (skills.length) sources.push(`Skill Genome (${skills.length} skills)`);
  if (projects.length) {
    sources.push(`Projects (${projects.length})`);
    for (const p of projects) {
      parts.push(`${p.title} ${p.description} ${parseJsonField(p.tech_stack, []).join(" ")}`);
    }
  }
  if (internships.length) {
    sources.push(`Internships (${internships.length})`);
    for (const i of internships) {
      parts.push(
        `${i.role_title} ${i.description || ""} ${parseJsonField(i.technologies_used, []).join(" ")}`
      );
    }
  }
  if (certs.length) {
    sources.push(`Certifications (${certs.length})`);
    for (const c of certs) {
      parts.push(`${c.title} ${parseJsonField(c.related_skills, []).join(" ")}`);
    }
  }
  if (latestResume?.raw_text) {
    sources.push("Uploaded Resume");
    parts.push(latestResume.raw_text.slice(0, 2500));
  }
  if (ghAccount) {
    sources.push(`GitHub (@${ghAccount.github_username})`);
    parts.push(Object.keys(parseJsonField(ghAccount.primary_languages, {})).join(" "));
    for (const r of ghAccount.repositories || []) {
      parts.push(`${r.repo_name} ${r.description || ""} ${parseJsonField(r.topics, []).join(" ")}`);
    }
  }

  return {
    studentSkills: skills,
    studentCorpus: parts.join(" ").trim() || "student profile",
    evidenceSources: sources.length ? sources : ["Student Profile"],
  };
}

async function generateAndPersistCareers(req, res, next) {
  try {
    const profile = await StudentProfile.findByPk(req.studentProfile.id);
    const [{ studentSkills, studentCorpus, evidenceSources }, roles] = await Promise.all([
      buildStudentCorpus(profile),
      JobRole.findAll({ where: { is_active: true } }),
    ]);

    const rolesWithRequirements = await Promise.all(
      roles.map(async (r) => ({
        role: serializeRole(r),
        requirements: await loadRoleRequirementsForAi(r.id),
      }))
    );

    const { data } = await aiClient.post("/ai/careers/recommend", {
      student_corpus: studentCorpus,
      evidence_sources: evidenceSources,
      student_skills: studentSkills,
      roles_with_requirements: rolesWithRequirements,
      career_interests: parseJsonField(profile.career_interests, []),
      preferred_roles: parseJsonField(profile.preferred_roles, []),
      cgpa: profile.cgpa !== null && profile.cgpa !== undefined ? toNum(profile.cgpa) : null,
      overall_genome_score: toNum(profile.overall_genome_score),
    });

    const now = new Date();
    for (const rec of data.recommendations || []) {
      const existing = await CareerRecommendation.findOne({
        where: { student_id: profile.id, job_role_id: rec.job_role_id },
      });
      const matchNames = (rec.matching_skills || []).map((m) => m.skill_name);
      const missNames = (rec.missing_skills || []).map((m) => m.skill_name);

      if (existing) {
        existing.match_percentage = rec.match_percentage;
        existing.eligibility_status = rec.eligibility_status;
        existing.matching_skills = matchNames;
        existing.missing_skills = missNames;
        existing.explanation = rec.explanation;
        existing.evidence_sources = rec.evidence_sources;
        existing.improvement_actions = rec.improvement_actions;
        existing.generated_at = now;
        await existing.save();
      } else {
        await CareerRecommendation.create({
          student_id: profile.id,
          job_role_id: rec.job_role_id,
          match_percentage: rec.match_percentage,
          eligibility_status: rec.eligibility_status,
          matching_skills: matchNames,
          missing_skills: missNames,
          explanation: rec.explanation,
          evidence_sources: rec.evidence_sources,
          improvement_actions: rec.improvement_actions,
          generated_at: now,
        });
      }
    }

    return res.json(data);
  } catch (err) {
    return next(err);
  }
}

export const getCareerRecommendations = generateAndPersistCareers;
export const regenerateCareerRecommendations = generateAndPersistCareers;
