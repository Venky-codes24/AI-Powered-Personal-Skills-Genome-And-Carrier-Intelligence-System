import { Op } from "sequelize";
import {
  Assessment,
  AssessmentResult,
  Question,
  Skill,
  SkillEvidence,
  StudentProfile,
  StudentSkill,
  parseJsonField,
  toNum,
} from "../models/index.js";
import { aiClient } from "../services/aiClient.js";

export async function listAssessments(req, res, next) {
  try {
    const assessments = await Assessment.findAll({
      where: { is_active: true },
      include: [
        { model: Skill, as: "skill" },
        { model: Question, as: "questions" },
      ],
    });

    const results = await AssessmentResult.findAll({
      where: { student_id: req.studentProfile.id },
      order: [["completed_at", "DESC"]],
    });

    const latestByAssessment = {};
    for (const r of results) {
      if (!(r.assessment_id in latestByAssessment)) {
        latestByAssessment[r.assessment_id] = r;
      }
    }

    return res.json(
      assessments.map((a) => {
        const last = latestByAssessment[a.id];
        return {
          id: a.id,
          title: a.title,
          description: a.description,
          skill_name: a.skill?.name || null,
          difficulty: a.difficulty,
          duration_minutes: a.duration_minutes,
          passing_score: toNum(a.passing_score),
          question_count: (a.questions || []).length,
          last_attempt_percentage: last ? toNum(last.percentage) : null,
          last_validated_level: last ? last.validated_level : null,
        };
      })
    );
  } catch (err) {
    return next(err);
  }
}

export async function getAssessmentDetail(req, res, next) {
  try {
    const assessmentId = Number(req.params.assessmentId);
    const assessment = await Assessment.findOne({
      where: { id: assessmentId, is_active: true },
      include: [
        { model: Skill, as: "skill" },
        { model: Question, as: "questions" },
      ],
    });
    if (!assessment) {
      return res.status(404).json({ detail: "Assessment not found." });
    }

    return res.json({
      id: assessment.id,
      title: assessment.title,
      description: assessment.description,
      skill_name: assessment.skill?.name || null,
      difficulty: assessment.difficulty,
      duration_minutes: assessment.duration_minutes,
      passing_score: toNum(assessment.passing_score),
      questions: (assessment.questions || []).map((q) => ({
        id: q.id,
        question_type: q.question_type,
        difficulty: q.difficulty,
        prompt: q.prompt,
        options: parseJsonField(q.options, []),
        marks: q.marks,
      })),
    });
  } catch (err) {
    return next(err);
  }
}

export async function generateDynamicAssessment(req, res, next) {
  try {
    const { skill_name, difficulty = "intermediate", count = 3 } = req.body || {};
    if (!skill_name || !String(skill_name).trim()) {
      return res.status(422).json({ detail: "skill_name is required." });
    }

    const cleanSkill = String(skill_name).trim();
    const { data: generated } = await aiClient.post("/ai/assessments/generate", {
      skill_name: cleanSkill,
      difficulty,
      count: Number(count),
    });

    const slug = cleanSkill.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    let skill = await Skill.findOne({ where: { [Op.or]: [{ slug }, { name: cleanSkill }] } });
    if (!skill) {
      skill = await Skill.create({
        name: cleanSkill,
        slug,
        category: "Software Development",
        created_at: new Date(),
      });
    }

    const title = `${cleanSkill} (${difficulty}) Dynamic Assessment`;
    const assessment = await Assessment.create({
      title,
      description: `AI-generated ${difficulty} validation assessment for ${cleanSkill}.`,
      skill_id: skill.id,
      difficulty,
      duration_minutes: 10,
      passing_score: 60.0,
      is_active: true,
      created_by: req.user.id,
      created_at: new Date(),
    });

    const createdQuestions = [];
    for (const q of generated.questions || []) {
      createdQuestions.push(
        await Question.create({
          assessment_id: assessment.id,
          question_type: q.question_type,
          difficulty: q.difficulty,
          prompt: q.prompt,
          options: q.options,
          correct_answer: q.correct_answer,
          explanation: q.explanation,
          marks: q.marks || 10,
        })
      );
    }

    return res.status(201).json({
      id: assessment.id,
      title: assessment.title,
      description: assessment.description,
      skill_name: skill.name,
      difficulty: assessment.difficulty,
      duration_minutes: assessment.duration_minutes,
      passing_score: toNum(assessment.passing_score),
      questions: createdQuestions.map((q) => ({
        id: q.id,
        question_type: q.question_type,
        difficulty: q.difficulty,
        prompt: q.prompt,
        options: parseJsonField(q.options, []),
        marks: q.marks,
      })),
    });
  } catch (err) {
    return next(err);
  }
}

export async function submitAssessment(req, res, next) {
  try {
    const assessmentId = Number(req.params.assessmentId);
    const { answers = {}, time_taken_seconds = null } = req.body || {};

    const assessment = await Assessment.findOne({
      where: { id: assessmentId, is_active: true },
      include: [
        { model: Skill, as: "skill" },
        { model: Question, as: "questions" },
      ],
    });
    if (!assessment) {
      return res.status(404).json({ detail: "Assessment not found." });
    }
    const questions = assessment.questions || [];
    if (!questions.length) {
      return res.status(400).json({ detail: "Assessment has no questions." });
    }

    const normalizedAnswers = {};
    for (const [k, v] of Object.entries(answers || {})) {
      if (v !== undefined && v !== null) normalizedAnswers[String(k)] = String(v);
    }

    const { data: evalRes } = await aiClient.post("/ai/assessments/evaluate", {
      questions: questions.map((q) => ({
        id: q.id,
        prompt: q.prompt,
        correct_answer: q.correct_answer,
        explanation: q.explanation,
        marks: q.marks,
      })),
      answers: normalizedAnswers,
      passing_score: toNum(assessment.passing_score),
    });

    const now = new Date();
    const result = await AssessmentResult.create({
      student_id: req.studentProfile.id,
      assessment_id: assessment.id,
      score_obtained: evalRes.score_obtained,
      max_score: evalRes.max_score,
      percentage: evalRes.percentage,
      validated_level: evalRes.validated_level,
      answers_submitted: normalizedAnswers,
      feedback_summary: {
        weak_topics: (evalRes.question_feedback || [])
          .filter((qf) => !qf.is_correct && qf.explanation)
          .map((qf) => qf.explanation),
      },
      time_taken_seconds,
      completed_at: now,
    });

    let selfReportedLevel = "none";
    if (assessment.skill_id) {
      let studentSkill = await StudentSkill.findOne({
        where: { student_id: req.studentProfile.id, skill_id: assessment.skill_id },
      });

      const statusVal = evalRes.passed ? "verified" : "partially_verified";
      if (!studentSkill) {
        studentSkill = await StudentSkill.create({
          student_id: req.studentProfile.id,
          skill_id: assessment.skill_id,
          self_reported_level: "none",
          validated_level: evalRes.validated_level,
          genome_score: evalRes.percentage,
          confidence_score: evalRes.confidence_level,
          validation_status: statusVal,
          is_hidden_skill: false,
          primary_source: "assessment",
          last_evaluated_at: now,
          created_at: now,
          updated_at: now,
        });
      } else {
        selfReportedLevel = studentSkill.self_reported_level;
        studentSkill.validated_level = evalRes.validated_level;
        studentSkill.genome_score = evalRes.percentage;
        studentSkill.confidence_score = evalRes.confidence_level;
        studentSkill.validation_status = statusVal;
        studentSkill.primary_source = "assessment";
        studentSkill.last_evaluated_at = now;
        studentSkill.updated_at = now;
        await studentSkill.save();
      }

      await SkillEvidence.create({
        student_skill_id: studentSkill.id,
        source_type: "assessment",
        source_reference_id: assessment.id,
        evidence_detail: `Scored ${toNum(evalRes.percentage).toFixed(1)}% (${evalRes.validated_level}) on '${assessment.title}'`,
        weight_contribution: evalRes.percentage,
        confidence: evalRes.confidence_level,
        recorded_at: now,
      });
    }

    const allSkills = await StudentSkill.findAll({
      where: { student_id: req.studentProfile.id },
    });
    if (allSkills.length) {
      const avg = allSkills.reduce((s, x) => s + toNum(x.genome_score), 0) / allSkills.length;
      const profile = await StudentProfile.findByPk(req.studentProfile.id);
      profile.overall_genome_score = Math.min(100.0, Math.round(avg * 100) / 100);
      profile.updated_at = now;
      await profile.save();
    }

    return res.json({
      result_id: result.id,
      assessment_id: assessment.id,
      assessment_title: assessment.title,
      skill_name: assessment.skill?.name || null,
      score_obtained: evalRes.score_obtained,
      max_score: evalRes.max_score,
      percentage: evalRes.percentage,
      passed: evalRes.passed,
      self_reported_level: selfReportedLevel,
      validated_level: evalRes.validated_level,
      confidence_level: evalRes.confidence_level,
      improvement_suggestions: evalRes.improvement_suggestions,
      question_feedback: evalRes.question_feedback,
      completed_at: result.completed_at,
    });
  } catch (err) {
    return next(err);
  }
}
