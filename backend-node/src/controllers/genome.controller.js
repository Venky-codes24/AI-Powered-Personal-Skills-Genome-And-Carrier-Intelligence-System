import {
  AssessmentResult,
  Certification,
  GitHubAccount,
  Internship,
  ProgressTracking,
  Project,
  Resume,
  Skill,
  SkillEvidence,
  StudentProfile,
  StudentSkill,
  toNum,
} from "../models/index.js";
import { aiClient } from "../services/aiClient.js";
import { runHiddenSkillDiscoverySync } from "../services/skillSync.js";

function todayDateStr() {
  return new Date().toISOString().slice(0, 10);
}

async function assembleGenome(profileId) {
  const [profile, projectsCount, internshipsCount, certificationsCount, snapshots] =
    await Promise.all([
      StudentProfile.findByPk(profileId, {
        include: [
          {
            model: StudentSkill,
            as: "student_skills",
            include: [
              { model: Skill, as: "skill" },
              { model: SkillEvidence, as: "evidence_items" },
            ],
          },
        ],
      }),
      Project.count({ where: { student_id: profileId } }),
      Internship.count({ where: { student_id: profileId } }),
      Certification.count({ where: { student_id: profileId } }),
      ProgressTracking.findAll({
        where: { student_id: profileId },
        order: [
          ["snapshot_date", "ASC"],
          ["id", "ASC"],
        ],
      }),
    ]);

  const skillsPayload = (profile.student_skills || []).map((ss) => {
    const evItems = [...(ss.evidence_items || [])].sort((a, b) => a.id - b.id);
    const evSources = [...new Set(evItems.map((e) => e.source_type))].sort();
    if (!evSources.length && ss.primary_source) {
      evSources.push(ss.primary_source);
    }
    return {
      student_skill_id: ss.id,
      skill_id: ss.skill_id,
      skill_name: ss.skill?.name || "Unknown",
      category: ss.skill?.category || "Software Development",
      self_reported_level: ss.self_reported_level,
      validated_level: ss.validated_level,
      genome_score: toNum(ss.genome_score),
      confidence_score: toNum(ss.confidence_score),
      industry_relevance_score: toNum(ss.skill?.industry_relevance_score, 50),
      validation_status: ss.validation_status,
      is_hidden_skill: Boolean(ss.is_hidden_skill),
      evidence_sources: evSources,
      evidence_items: evItems.map((ev) => ({
        id: ev.id,
        source_type: ev.source_type,
        evidence_detail: ev.evidence_detail,
        weight_contribution: toNum(ev.weight_contribution),
        confidence: toNum(ev.confidence),
        recorded_at: ev.recorded_at,
      })),
    };
  });

  const progressHistory = snapshots.map((snap) => ({
    id: snap.id,
    snapshot_date: snap.snapshot_date,
    overall_genome_score: toNum(snap.overall_genome_score),
    validated_skills_count: snap.validated_skills_count,
    hidden_skills_count: snap.hidden_skills_count,
    assessments_completed: snap.assessments_completed,
    roadmap_progress_pct: toNum(snap.roadmap_progress_pct),
    event_note: snap.event_note,
  }));

  const { data } = await aiClient.post("/ai/genome/score", {
    skills: skillsPayload,
    projects_count: projectsCount,
    internships_count: internshipsCount,
    certifications_count: certificationsCount,
    progress_history: progressHistory,
  });

  return { profile, genome: data };
}

export async function recalculateAndSaveGenome(profileId) {
  await runHiddenSkillDiscoverySync(profileId);
  const { profile, genome } = await assembleGenome(profileId);

  const now = new Date();
  profile.overall_genome_score = genome.overall_genome_score;
  profile.placement_readiness_score = genome.placement_readiness_score;
  profile.updated_at = now;
  await profile.save();

  const assessmentsCompleted = await AssessmentResult.count({
    where: { student_id: profileId },
  });
  const today = todayDateStr();
  let snapshot = await ProgressTracking.findOne({
    where: { student_id: profileId, snapshot_date: today },
    order: [["id", "DESC"]],
  });

  if (!snapshot) {
    await ProgressTracking.create({
      student_id: profileId,
      snapshot_date: today,
      overall_genome_score: genome.overall_genome_score,
      validated_skills_count: genome.verified_count,
      hidden_skills_count: genome.hidden_skills_count,
      assessments_completed: assessmentsCompleted,
      roadmap_progress_pct: 0.0,
      event_note: "Skill Genome synchronized & recalculated",
      created_at: now,
    });
  } else {
    snapshot.overall_genome_score = genome.overall_genome_score;
    snapshot.validated_skills_count = genome.verified_count;
    snapshot.hidden_skills_count = genome.hidden_skills_count;
    snapshot.assessments_completed = assessmentsCompleted;
    snapshot.event_note = "Skill Genome synchronized & recalculated";
    await snapshot.save();
  }

  const finalRes = await assembleGenome(profileId);
  return finalRes.genome;
}

export async function getMySkillGenome(req, res, next) {
  try {
    const profileId = req.studentProfile.id;
    const [hasSnapshot, projCnt, intCnt, certCnt, resCnt, ghCnt, skCnt] = await Promise.all([
      ProgressTracking.findOne({ where: { student_id: profileId } }),
      Project.count({ where: { student_id: profileId } }),
      Internship.count({ where: { student_id: profileId } }),
      Certification.count({ where: { student_id: profileId } }),
      Resume.count({ where: { student_id: profileId } }),
      GitHubAccount.count({ where: { student_id: profileId } }),
      StudentSkill.count({ where: { student_id: profileId } }),
    ]);

    const hasEvidence = projCnt + intCnt + certCnt + resCnt + ghCnt > 0;
    if (!hasSnapshot && (hasEvidence || skCnt === 0)) {
      const initialized = await recalculateAndSaveGenome(profileId);
      return res.json(initialized);
    }

    const { genome } = await assembleGenome(profileId);
    return res.json(genome);
  } catch (err) {
    return next(err);
  }
}

export async function recalculateSkillGenomeEndpoint(req, res, next) {
  try {
    const updated = await recalculateAndSaveGenome(req.studentProfile.id);
    return res.json(updated);
  } catch (err) {
    return next(err);
  }
}
