import { Op } from "sequelize";
import {
  Assessment,
  AssessmentResult,
  Certification,
  GitHubAccount,
  GitHubRepository,
  Internship,
  Project,
  Resume,
  Skill,
  SkillEvidence,
  StudentProfile,
  StudentSkill,
  parseJsonField,
  toNum,
} from "../models/index.js";
import { aiClient } from "./aiClient.js";

export async function loadPortfolioPayloadForAi(profileId) {
  const profile = await StudentProfile.findByPk(profileId, {
    include: [
      { model: Project, as: "projects" },
      { model: Internship, as: "internships" },
      { model: Certification, as: "certifications" },
      {
        model: StudentSkill,
        as: "student_skills",
        include: [
          { model: Skill, as: "skill" },
          { model: SkillEvidence, as: "evidence_items" },
        ],
      },
    ],
  });

  const resumes = await Resume.findAll({ where: { student_id: profileId } });
  const ghAccount = await GitHubAccount.findOne({
    where: { student_id: profileId },
    include: [{ model: GitHubRepository, as: "repositories" }],
  });
  const assessmentResults = await AssessmentResult.findAll({
    where: { student_id: profileId },
    include: [{ model: Assessment, as: "assessment", include: [{ model: Skill, as: "skill" }] }],
  });

  const passedAssessments = [];
  for (const res of assessmentResults) {
    if (res.assessment?.skill && toNum(res.percentage) >= toNum(res.assessment.passing_score)) {
      passedAssessments.push({
        skill_name: res.assessment.skill.name,
        percentage: toNum(res.percentage),
        confidence: Math.min(98.0, 60.0 + toNum(res.percentage) * 0.35),
      });
    }
  }

  return {
    profile,
    aiPayload: {
      projects: (profile.projects || []).map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description,
        tech_stack: parseJsonField(p.tech_stack, []),
      })),
      internships: (profile.internships || []).map((i) => ({
        id: i.id,
        company_name: i.company_name,
        role_title: i.role_title,
        description: i.description,
        technologies_used: parseJsonField(i.technologies_used, []),
      })),
      certifications: (profile.certifications || []).map((c) => ({
        id: c.id,
        title: c.title,
        related_skills: parseJsonField(c.related_skills, []),
      })),
      resumes: resumes.map((r) => ({
        id: r.id,
        file_name: r.file_name,
        raw_text: r.raw_text,
      })),
      github_repositories: (ghAccount?.repositories || []).map((r) => ({
        id: r.id,
        repo_name: r.repo_name,
        description: r.description,
        languages_breakdown: parseJsonField(r.languages_breakdown, {}),
        topics: parseJsonField(r.topics, []),
      })),
      existing_skills: (profile.student_skills || []).map((ss) => ({
        skill_name: ss.skill?.name,
        self_reported_level: ss.self_reported_level,
        validation_status: ss.validation_status,
        genome_score: toNum(ss.genome_score),
        confidence_score: toNum(ss.confidence_score),
      })),
      passed_assessments: passedAssessments,
    },
  };
}

export async function runHiddenSkillDiscoverySync(profileId) {
  const { profile, aiPayload } = await loadPortfolioPayloadForAi(profileId);
  const { data: aiResult } = await aiClient.post("/ai/skills/discover", aiPayload);

  const now = new Date();
  for (const item of aiResult.discovered_skills || []) {
    let skill = await Skill.findOne({
      where: { [Op.or]: [{ slug: item.slug }, { name: item.skill_name }] },
    });
    if (!skill) {
      skill = await Skill.create({
        name: item.skill_name,
        slug: item.slug,
        category: item.category,
        industry_relevance_score: item.industry_relevance,
        aliases: [],
        created_at: now,
      });
    }

    let studentSkill = await StudentSkill.findOne({
      where: { student_id: profile.id, skill_id: skill.id },
    });

    if (!studentSkill) {
      studentSkill = await StudentSkill.create({
        student_id: profile.id,
        skill_id: skill.id,
        self_reported_level: "none",
        validated_level: "unverified",
        genome_score: item.genome_score,
        confidence_score: item.confidence_score,
        validation_status: item.validation_status,
        is_hidden_skill: Boolean(item.is_hidden_skill),
        primary_source: item.primary_source,
        created_at: now,
        updated_at: now,
      });
    } else if (studentSkill.validation_status !== "verified") {
      if (studentSkill.self_reported_level === "none") {
        studentSkill.is_hidden_skill = true;
      }
      studentSkill.validation_status = item.validation_status;
      studentSkill.confidence_score = Math.max(
        toNum(studentSkill.confidence_score),
        toNum(item.confidence_score)
      );
      studentSkill.genome_score = Math.max(
        toNum(studentSkill.genome_score),
        toNum(item.genome_score)
      );
      if (!studentSkill.primary_source) {
        studentSkill.primary_source = item.primary_source;
      }
      studentSkill.updated_at = now;
      await studentSkill.save();
    }

    await SkillEvidence.destroy({
      where: {
        student_skill_id: studentSkill.id,
        source_type: { [Op.notIn]: ["self_declared", "assessment"] },
      },
    });

    for (const ev of item.evidence_items || []) {
      await SkillEvidence.create({
        student_skill_id: studentSkill.id,
        source_type: ev.source_type,
        source_reference_id: ev.source_reference_id ?? null,
        evidence_detail: ev.evidence_detail,
        weight_contribution: ev.weight_contribution,
        confidence: ev.confidence,
        recorded_at: now,
      });
    }
  }

  const allSkills = await StudentSkill.findAll({
    where: { student_id: profile.id },
    include: [
      { model: Skill, as: "skill" },
      { model: SkillEvidence, as: "evidence_items" },
    ],
  });

  const avgSkill = allSkills.length
    ? allSkills.reduce((sum, s) => sum + toNum(s.genome_score), 0) / allSkills.length
    : 0;
  const verifiedBonus = allSkills.filter((s) => s.validation_status === "verified").length * 3.0;
  profile.overall_genome_score = Math.min(100.0, Math.round((avgSkill + verifiedBonus) * 100) / 100);
  profile.updated_at = now;
  await profile.save();

  const sorted = [...allSkills].sort((a, b) => toNum(b.genome_score) - toNum(a.genome_score));
  let hiddenCount = 0;
  let verifiedCount = 0;
  let inferredCount = 0;

  const skillsOut = sorted.map((ss) => {
    if (ss.is_hidden_skill) hiddenCount += 1;
    if (ss.validation_status === "verified") verifiedCount += 1;
    else if (ss.validation_status === "inferred" || ss.validation_status === "partially_verified") {
      inferredCount += 1;
    }
    const evItems = ss.evidence_items || [];
    return {
      student_skill_id: ss.id,
      skill_name: ss.skill?.name || "Unknown",
      category: ss.skill?.category || "Software Development",
      is_hidden_skill: Boolean(ss.is_hidden_skill),
      validation_status: ss.validation_status,
      confidence_score: toNum(ss.confidence_score),
      genome_score: toNum(ss.genome_score),
      evidence_sources: [...new Set(evItems.map((e) => e.source_type))].sort(),
      evidence_details: evItems.slice(0, 5).map((e) => e.evidence_detail),
    };
  });

  return {
    total_skills: skillsOut.length,
    hidden_skills_count: hiddenCount,
    verified_count: verifiedCount,
    inferred_count: inferredCount,
    skills: skillsOut,
    methodology_note: aiResult.methodology_note,
  };
}
