import {
  LearningRoadmap,
  ProgressTracking,
  StudentSkill,
  parseJsonField,
  toNum,
} from "../models/index.js";
import { aiClient } from "../services/aiClient.js";
import {
  loadRoleRequirementsForAi,
  loadStudentSkillsForAi,
  resolveTargetRole,
  runAndPersistSkillGaps,
  serializeRole,
} from "./careers.controller.js";

function serializeRoadmap(rm) {
  const steps = parseJsonField(rm.roadmap_steps, []);
  const completedSteps = steps.filter((s) => Boolean(s.completed)).length;
  const totalEstimatedHours = steps.reduce((sum, s) => sum + Number(s.estimated_hours || 0), 0);

  return {
    id: rm.id,
    job_role_id: rm.job_role_id,
    title: rm.title,
    target_role_name: rm.target_role_name,
    completion_percentage: toNum(rm.completion_percentage),
    total_steps: steps.length,
    completed_steps: completedSteps,
    total_estimated_hours: totalEstimatedHours,
    roadmap_steps: steps,
    created_at: rm.created_at,
    updated_at: rm.updated_at,
  };
}

async function syncProgressRoadmapPct(profile, pct) {
  const today = new Date().toISOString().slice(0, 10);
  const snapshot = await ProgressTracking.findOne({
    where: { student_id: profile.id, snapshot_date: today },
    order: [["id", "DESC"]],
  });

  if (snapshot) {
    snapshot.roadmap_progress_pct = pct;
    snapshot.event_note = "Learning Roadmap updated";
    await snapshot.save();
  } else {
    const skills = await StudentSkill.findAll({ where: { student_id: profile.id } });
    const validatedCount = skills.filter((s) => s.validation_status === "verified").length;
    const hiddenCount = skills.filter((s) => Boolean(s.is_hidden_skill)).length;

    await ProgressTracking.create({
      student_id: profile.id,
      snapshot_date: today,
      overall_genome_score: toNum(profile.overall_genome_score),
      validated_skills_count: validatedCount,
      hidden_skills_count: hiddenCount,
      assessments_completed: 0,
      roadmap_progress_pct: pct,
      event_note: "Learning Roadmap updated",
      created_at: new Date(),
    });
  }
}

async function buildAndPersistRoadmap(profile, roleId = null, weeklyHours = 10) {
  const role = await resolveTargetRole(profile, roleId);
  await runAndPersistSkillGaps(profile, role);

  const [studentSkills, requirements] = await Promise.all([
    loadStudentSkillsForAi(profile.id),
    loadRoleRequirementsForAi(role.id),
  ]);

  const { data: built } = await aiClient.post("/ai/roadmap/generate", {
    student_skills: studentSkills,
    role: serializeRole(role),
    requirements,
    weekly_hours: Number(weeklyHours || 10),
  });

  const now = new Date();
  let roadmap = await LearningRoadmap.findOne({
    where: { student_id: profile.id, job_role_id: role.id },
  });

  if (roadmap) {
    roadmap.title = built.title;
    roadmap.target_role_name = built.target_role_name;
    roadmap.roadmap_steps = built.roadmap_steps;
    roadmap.completion_percentage = 0.0;
    roadmap.updated_at = now;
    await roadmap.save();
  } else {
    roadmap = await LearningRoadmap.create({
      student_id: profile.id,
      job_role_id: role.id,
      title: built.title,
      target_role_name: built.target_role_name,
      roadmap_steps: built.roadmap_steps,
      completion_percentage: 0.0,
      created_at: now,
      updated_at: now,
    });
  }

  await syncProgressRoadmapPct(profile, 0.0);
  return serializeRoadmap(roadmap);
}

export async function readMyRoadmaps(req, res, next) {
  try {
    const roadmaps = await LearningRoadmap.findAll({
      where: { student_id: req.studentProfile.id },
      order: [
        ["updated_at", "DESC"],
        ["id", "DESC"],
      ],
    });

    if (!roadmaps.length) {
      const created = await buildAndPersistRoadmap(req.studentProfile, null, 10);
      return res.json({ active_roadmap: created, roadmaps: [created] });
    }

    const serialized = roadmaps.map(serializeRoadmap);
    return res.json({ active_roadmap: serialized[0], roadmaps: serialized });
  } catch (err) {
    return next(err);
  }
}

export async function generateRoadmapEndpoint(req, res, next) {
  try {
    const { role_id = null, weekly_hours = 10 } = req.body || {};
    const created = await buildAndPersistRoadmap(req.studentProfile, role_id, weekly_hours);
    return res.json(created);
  } catch (err) {
    return next(err);
  }
}

export async function toggleRoadmapStep(req, res, next) {
  try {
    const roadmapId = Number(req.params.roadmapId);
    const stepId = Number(req.params.stepId);
    const completed = Boolean(req.body?.completed);

    const roadmap = await LearningRoadmap.findOne({
      where: { id: roadmapId, student_id: req.studentProfile.id },
    });
    if (!roadmap) {
      return res.status(404).json({ detail: "Learning roadmap not found." });
    }

    const steps = parseJsonField(roadmap.roadmap_steps, []).map((s) => ({ ...s }));
    const nowIso = new Date().toISOString();
    let found = false;
    for (const step of steps) {
      if (Number(step.step_id) === stepId) {
        step.completed = completed;
        step.completed_at = completed ? nowIso : null;
        found = true;
        break;
      }
    }

    if (!found) {
      return res.status(404).json({ detail: "Roadmap milestone step not found." });
    }

    const done = steps.filter((s) => Boolean(s.completed)).length;
    const pct = steps.length ? Math.round((done / steps.length) * 1000) / 10 : 0.0;

    roadmap.roadmap_steps = steps;
    roadmap.completion_percentage = pct;
    roadmap.updated_at = new Date();
    await roadmap.save();

    await syncProgressRoadmapPct(req.studentProfile, pct);
    return res.json(serializeRoadmap(roadmap));
  } catch (err) {
    return next(err);
  }
}

export async function deleteRoadmap(req, res, next) {
  try {
    const roadmapId = Number(req.params.roadmapId);
    const roadmap = await LearningRoadmap.findOne({
      where: { id: roadmapId, student_id: req.studentProfile.id },
    });
    if (!roadmap) {
      return res.status(404).json({ detail: "Learning roadmap not found." });
    }
    await roadmap.destroy();
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
}
