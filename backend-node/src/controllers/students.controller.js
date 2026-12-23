import { Op } from "sequelize";
import {
  AcademicDetail,
  Certification,
  Internship,
  Project,
  Resume,
  ResumeAnalysis,
  Skill,
  SkillEvidence,
  StudentProfile,
  StudentSkill,
  parseJsonField,
  toNum,
} from "../models/index.js";

const SELF_REPORTED_WEIGHTS = {
  beginner: 30.0,
  intermediate: 55.0,
  advanced: 75.0,
  expert: 85.0,
};

const SKILL_CATEGORIES = [
  "Programming Languages",
  "Web Development",
  "Artificial Intelligence",
  "Machine Learning",
  "Data Science",
  "Databases",
  "Cloud Computing",
  "Software Development",
  "Problem Solving",
  "Development Tools",
];

function slugify(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function loadHydratedProfile(profileId) {
  return StudentProfile.findByPk(profileId, {
    include: [
      { model: AcademicDetail, as: "academic_details" },
      { model: Project, as: "projects" },
      { model: Internship, as: "internships" },
      { model: Certification, as: "certifications" },
      {
        model: StudentSkill,
        as: "student_skills",
        include: [{ model: Skill, as: "skill" }],
      },
    ],
  });
}

function computeProfileCompletion(profile) {
  const careerInterests = parseJsonField(profile.career_interests, []);
  const checks = [
    Boolean(profile.phone_number),
    Boolean(profile.college_name),
    Boolean(profile.department),
    Boolean(profile.graduation_year),
    profile.cgpa !== null && profile.cgpa !== undefined,
    Boolean(profile.headline),
    Boolean(profile.github_url || profile.linkedin_url),
    careerInterests.length > 0,
    (profile.projects || []).length > 0,
    (profile.student_skills || []).length > 0,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

async function recalculateProfileScores(profileId) {
  const profile = await loadHydratedProfile(profileId);
  if (!profile) return null;

  const skills = profile.student_skills || [];
  const avgSkillScore = skills.length
    ? skills.reduce((sum, s) => sum + toNum(s.genome_score), 0) / skills.length
    : 0.0;

  const completion = computeProfileCompletion(profile);
  const projectFactor = Math.min((profile.projects || []).length * 15.0, 30.0);
  const internshipFactor = Math.min((profile.internships || []).length * 20.0, 20.0);
  const certFactor = Math.min((profile.certifications || []).length * 10.0, 15.0);
  const skillFactor = Math.min(avgSkillScore * 0.35, 35.0);

  const readiness = Math.min(
    100.0,
    Math.round((projectFactor + internshipFactor + certFactor + skillFactor) * 100) / 100
  );
  const genomeScore = skills.length
    ? Math.min(100.0, Math.round((avgSkillScore * 0.75 + completion * 0.25) * 100) / 100)
    : Math.round(completion * 0.2 * 100) / 100;

  profile.overall_genome_score = genomeScore;
  profile.placement_readiness_score = readiness;
  profile.updated_at = new Date();
  await profile.save();
  return profile;
}

function serializeProfile(profile, user) {
  const skillsOut = (profile.student_skills || []).map((ss) => ({
    id: ss.id,
    skill_id: ss.skill_id,
    skill_name: ss.skill?.name || "Unknown",
    category: ss.skill?.category || "Software Development",
    self_reported_level: ss.self_reported_level,
    validated_level: ss.validated_level,
    genome_score: toNum(ss.genome_score),
    confidence_score: toNum(ss.confidence_score),
    validation_status: ss.validation_status,
    is_hidden_skill: Boolean(ss.is_hidden_skill),
    primary_source: ss.primary_source,
  }));

  return {
    id: profile.id,
    user_id: profile.user_id,
    full_name: user.full_name,
    email: user.email,
    phone_number: profile.phone_number,
    college_name: profile.college_name,
    department: profile.department,
    graduation_year: profile.graduation_year,
    cgpa: profile.cgpa !== null && profile.cgpa !== undefined ? toNum(profile.cgpa) : null,
    headline: profile.headline,
    bio: profile.bio,
    career_interests: parseJsonField(profile.career_interests, []),
    preferred_roles: parseJsonField(profile.preferred_roles, []),
    github_url: profile.github_url,
    linkedin_url: profile.linkedin_url,
    portfolio_url: profile.portfolio_url,
    overall_genome_score: toNum(profile.overall_genome_score),
    placement_readiness_score: toNum(profile.placement_readiness_score),
    profile_completion_percentage: computeProfileCompletion(profile),
    academics: profile.academic_details || [],
    projects: (profile.projects || []).map((p) => ({
      ...p.toJSON(),
      tech_stack: parseJsonField(p.tech_stack, []),
    })),
    internships: (profile.internships || []).map((i) => ({
      ...i.toJSON(),
      technologies_used: parseJsonField(i.technologies_used, []),
    })),
    certifications: (profile.certifications || []).map((c) => ({
      ...c.toJSON(),
      related_skills: parseJsonField(c.related_skills, []),
    })),
    skills: skillsOut,
  };
}

export async function getMyProfile(req, res, next) {
  try {
    const profile = await loadHydratedProfile(req.studentProfile.id);
    return res.json(serializeProfile(profile, req.user));
  } catch (err) {
    return next(err);
  }
}

export async function updateMyProfile(req, res, next) {
  try {
    const data = req.body || {};
    if (typeof data.full_name === "string" && data.full_name.trim().length >= 2) {
      req.user.full_name = data.full_name.trim();
      req.user.updated_at = new Date();
      await req.user.save();
    }

    const allowedFields = [
      "phone_number",
      "college_name",
      "department",
      "graduation_year",
      "cgpa",
      "headline",
      "bio",
      "career_interests",
      "preferred_roles",
      "github_url",
      "linkedin_url",
      "portfolio_url",
    ];
    for (const field of allowedFields) {
      if (field in data) {
        req.studentProfile[field] = data[field];
      }
    }
    req.studentProfile.updated_at = new Date();
    await req.studentProfile.save();

    const updated = await recalculateProfileScores(req.studentProfile.id);
    return res.json(serializeProfile(updated, req.user));
  } catch (err) {
    return next(err);
  }
}

export async function addOrUpdateSkill(req, res, next) {
  try {
    const { skill_name, category, self_reported_level } = req.body || {};
    const cleanName = typeof skill_name === "string" ? skill_name.trim() : "";
    if (!cleanName) {
      return res.status(422).json({ detail: "skill_name is required." });
    }

    const slug = slugify(cleanName);
    let skill = await Skill.findOne({
      where: { [Op.or]: [{ slug }, { name: cleanName }] },
    });
    if (!skill) {
      const cat = SKILL_CATEGORIES.includes(category) ? category : "Programming Languages";
      skill = await Skill.create({
        name: cleanName,
        slug,
        category: cat,
        created_at: new Date(),
      });
    }

    const rawLevel = String(self_reported_level || "intermediate").toLowerCase();
    const level = rawLevel in SELF_REPORTED_WEIGHTS ? rawLevel : "intermediate";
    const score = SELF_REPORTED_WEIGHTS[level];
    const now = new Date();

    let studentSkill = await StudentSkill.findOne({
      where: { student_id: req.studentProfile.id, skill_id: skill.id },
    });

    if (!studentSkill) {
      studentSkill = await StudentSkill.create({
        student_id: req.studentProfile.id,
        skill_id: skill.id,
        self_reported_level: level,
        validated_level: "unverified",
        genome_score: score,
        confidence_score: 35.0,
        validation_status: "self_reported",
        is_hidden_skill: false,
        primary_source: "self_declared",
        created_at: now,
        updated_at: now,
      });

      await SkillEvidence.create({
        student_skill_id: studentSkill.id,
        source_type: "self_declared",
        evidence_detail: `Self-reported ${level} proficiency in ${skill.name}`,
        weight_contribution: score,
        confidence: 35.0,
        recorded_at: now,
      });
    } else {
      studentSkill.self_reported_level = level;
      if (studentSkill.validation_status === "self_reported") {
        studentSkill.genome_score = score;
      }
      studentSkill.updated_at = now;
      await studentSkill.save();
    }

    await recalculateProfileScores(req.studentProfile.id);

    return res.status(201).json({
      id: studentSkill.id,
      skill_id: studentSkill.skill_id,
      skill_name: skill.name,
      category: skill.category,
      self_reported_level: studentSkill.self_reported_level,
      validated_level: studentSkill.validated_level,
      genome_score: toNum(studentSkill.genome_score),
      confidence_score: toNum(studentSkill.confidence_score),
      validation_status: studentSkill.validation_status,
      is_hidden_skill: Boolean(studentSkill.is_hidden_skill),
      primary_source: studentSkill.primary_source,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteMySkill(req, res, next) {
  try {
    const id = Number(req.params.studentSkillId);
    const item = await StudentSkill.findOne({
      where: { id, student_id: req.studentProfile.id },
    });
    if (!item) {
      return res.status(404).json({ detail: "Skill entry not found." });
    }
    await item.destroy();
    await recalculateProfileScores(req.studentProfile.id);
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
}

export async function addAcademic(req, res, next) {
  try {
    const { degree, institution, field_of_study, start_year, end_year, grade_or_cgpa, is_current } =
      req.body || {};
    if (!degree || String(degree).trim().length < 2 || !institution || String(institution).trim().length < 2) {
      return res.status(422).json({ detail: "degree and institution are required." });
    }

    const record = await AcademicDetail.create({
      student_id: req.studentProfile.id,
      degree: String(degree).trim(),
      institution: String(institution).trim(),
      field_of_study: field_of_study || null,
      start_year: start_year || null,
      end_year: end_year || null,
      grade_or_cgpa: grade_or_cgpa || null,
      is_current: Boolean(is_current),
      created_at: new Date(),
    });
    await recalculateProfileScores(req.studentProfile.id);
    return res.status(201).json(record);
  } catch (err) {
    return next(err);
  }
}

export async function addProject(req, res, next) {
  try {
    const { title, description, tech_stack, role_played, project_url, repo_url, start_date, end_date, is_ongoing } =
      req.body || {};
    if (!title || String(title).trim().length < 2) {
      return res.status(422).json({ detail: "Project title must be at least 2 characters." });
    }
    if (!description || String(description).trim().length < 10) {
      return res
        .status(422)
        .json({ detail: "Project description must be at least 10 characters." });
    }

    const record = await Project.create({
      student_id: req.studentProfile.id,
      title: String(title).trim(),
      description: String(description).trim(),
      tech_stack: Array.isArray(tech_stack) ? tech_stack : [],
      role_played: role_played || null,
      project_url: project_url || null,
      repo_url: repo_url || null,
      start_date: start_date || null,
      end_date: end_date || null,
      is_ongoing: Boolean(is_ongoing),
      created_at: new Date(),
    });
    await recalculateProfileScores(req.studentProfile.id);
    return res.status(201).json({
      ...record.toJSON(),
      tech_stack: parseJsonField(record.tech_stack, []),
    });
  } catch (err) {
    return next(err);
  }
}

export async function addInternship(req, res, next) {
  try {
    const { company_name, role_title, description, technologies_used, location, start_date, end_date, is_current } =
      req.body || {};
    if (!company_name || String(company_name).trim().length < 2 || !role_title || String(role_title).trim().length < 2) {
      return res.status(422).json({ detail: "company_name and role_title are required." });
    }

    const record = await Internship.create({
      student_id: req.studentProfile.id,
      company_name: String(company_name).trim(),
      role_title: String(role_title).trim(),
      description: description || null,
      technologies_used: Array.isArray(technologies_used) ? technologies_used : [],
      location: location || null,
      start_date: start_date || null,
      end_date: end_date || null,
      is_current: Boolean(is_current),
      created_at: new Date(),
    });
    await recalculateProfileScores(req.studentProfile.id);
    return res.status(201).json({
      ...record.toJSON(),
      technologies_used: parseJsonField(record.technologies_used, []),
    });
  } catch (err) {
    return next(err);
  }
}

export async function addCertification(req, res, next) {
  try {
    const { title, issuing_organization, credential_id, credential_url, issue_date, expiry_date, related_skills } =
      req.body || {};
    if (!title || String(title).trim().length < 2 || !issuing_organization || String(issuing_organization).trim().length < 2) {
      return res.status(422).json({ detail: "title and issuing_organization are required." });
    }

    const record = await Certification.create({
      student_id: req.studentProfile.id,
      title: String(title).trim(),
      issuing_organization: String(issuing_organization).trim(),
      credential_id: credential_id || null,
      credential_url: credential_url || null,
      issue_date: issue_date || null,
      expiry_date: expiry_date || null,
      related_skills: Array.isArray(related_skills) ? related_skills : [],
      created_at: new Date(),
    });
    await recalculateProfileScores(req.studentProfile.id);
    return res.status(201).json({
      ...record.toJSON(),
      related_skills: parseJsonField(record.related_skills, []),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getStudentDashboard(req, res, next) {
  try {
    const profile = await loadHydratedProfile(req.studentProfile.id);
    const skills = profile.student_skills || [];
    const validatedCount = skills.filter((s) => s.validation_status === "verified").length;
    const hiddenCount = skills.filter((s) => Boolean(s.is_hidden_skill)).length;

    const categoryMap = Object.fromEntries(SKILL_CATEGORIES.map((cat) => [cat, []]));
    for (const ss of skills) {
      const cat = ss.skill?.category;
      if (cat && cat in categoryMap) {
        categoryMap[cat].push(toNum(ss.genome_score));
      }
    }

    const categoryBreakdown = Object.entries(categoryMap).map(([category, scores]) => ({
      category,
      short_label: category.length > 14 ? category.split(" ")[0] : category,
      score: scores.length
        ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
        : 0.0,
      skill_count: scores.length,
    }));

    const completion = computeProfileCompletion(profile);
    const recentActivities = [];
    for (const p of [...(profile.projects || [])]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 3)) {
      recentActivities.push({
        type: "project",
        title: `Added project: ${p.title}`,
        timestamp: new Date(p.created_at).toISOString(),
      });
    }
    for (const i of [...(profile.internships || [])]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 2)) {
      recentActivities.push({
        type: "internship",
        title: `Added internship at ${i.company_name}`,
        timestamp: new Date(i.created_at).toISOString(),
      });
    }
    if (!recentActivities.length) {
      recentActivities.push({
        type: "system",
        title: "Account initialized — complete your profile to build your Skill Genome",
        timestamp: new Date(profile.created_at).toISOString(),
      });
    }

    const readinessBreakdown = [
      { dimension: "Profile Completeness", score: completion },
      { dimension: "Technical Skills", score: Math.min(100, skills.length * 15) },
      { dimension: "Projects Portfolio", score: Math.min(100, (profile.projects || []).length * 35) },
      {
        dimension: "Internships & Certs",
        score: Math.min(
          100,
          (profile.internships || []).length * 50 + (profile.certifications || []).length * 25
        ),
      },
    ];

    const nextSteps = [];
    if (completion < 80) {
      nextSteps.push({
        title: "Complete your student profile",
        detail: "Add college, CGPA, GitHub URL, and career interests.",
        action_path: "/student/profile",
      });
    }
    if ((profile.projects || []).length === 0) {
      nextSteps.push({
        title: "Add at least 1 technical project",
        detail: "Projects feed the Hidden Skill Discovery Engine.",
        action_path: "/student/profile",
      });
    }
    if (skills.length === 0) {
      nextSteps.push({
        title: "Upload Resume or Sync GitHub",
        detail: "Extract skills via NLP and repository analysis to populate your Skill Genome.",
        action_path: "/student/resume",
      });
    }
    nextSteps.push(
      {
        title: "Explore Your Skill Genome",
        detail: "Inspect multi-source skill evidence, confidence scores, and domain strengths.",
        action_path: "/student/genome",
      },
      {
        title: "Run Skill Gap & Career Matching",
        detail: "Compare your Skill Genome against industry roles and view explainable matches.",
        action_path: "/student/careers",
      }
    );

    const latestResume = await Resume.findOne({
      where: { student_id: profile.id },
      include: [{ model: ResumeAnalysis, as: "analysis" }],
      order: [["uploaded_at", "DESC"]],
    });

    const resumeAtsScore = latestResume?.analysis
      ? toNum(latestResume.analysis.estimated_ats_score)
      : null;

    return res.json({
      student_name: req.user.full_name,
      headline: profile.headline,
      department: profile.department,
      graduation_year: profile.graduation_year,
      profile_completion_percentage: completion,
      overall_genome_score: toNum(profile.overall_genome_score),
      placement_readiness_score: toNum(profile.placement_readiness_score),
      resume_ats_score: resumeAtsScore,
      total_identified_skills: skills.length,
      validated_skills_count: validatedCount,
      hidden_skills_count: hiddenCount,
      projects_count: (profile.projects || []).length,
      internships_count: (profile.internships || []).length,
      certifications_count: (profile.certifications || []).length,
      category_breakdown: categoryBreakdown,
      recent_activities: recentActivities,
      readiness_breakdown: readinessBreakdown,
      next_steps: nextSteps,
    });
  } catch (err) {
    return next(err);
  }
}
