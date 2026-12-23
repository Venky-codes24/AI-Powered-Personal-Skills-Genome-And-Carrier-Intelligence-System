import {
  CompanyRequirement,
  InterviewFeedback,
  InterviewSession,
  JobRequirement,
  JobRole,
  Skill,
  parseJsonField,
  toNum,
} from "../models/index.js";
import { aiClient } from "../services/aiClient.js";

const INTERVIEW_TOPICS = [
  "Role-Targeted Mix",
  "Python",
  "SQL",
  "Machine Learning",
  "DSA",
  "Backend & REST APIs",
  "Web & React",
  "HR & Behavioral",
];

function serializeQuestion(fb, idx) {
  const isAnswered = fb.student_answer !== null && fb.student_answer !== undefined;
  return {
    id: fb.id,
    question_number: idx,
    question_text: fb.question_text,
    student_answer: fb.student_answer,
    ai_feedback: isAnswered ? fb.ai_feedback : null,
    ideal_answer_summary: isAnswered ? fb.ideal_answer_summary : null,
    score: isAnswered ? toNum(fb.score) : null,
    is_answered: isAnswered,
  };
}

function serializeSessionSummary(session, feedbackItems = []) {
  const answeredCount = feedbackItems.filter(
    (item) => item.student_answer !== null && item.student_answer !== undefined
  ).length;
  return {
    id: session.id,
    job_role_id: session.job_role_id,
    topic: session.topic,
    difficulty: session.difficulty,
    questions_count: session.questions_count,
    answered_count: answeredCount,
    overall_score: toNum(session.overall_score),
    status: session.status,
    started_at: session.started_at,
    completed_at: session.completed_at,
  };
}

function serializeSessionDetail(session) {
  const items = [...(session.feedback_items || [])].sort((a, b) => a.id - b.id);
  return {
    ...serializeSessionSummary(session, items),
    questions: items.map((fb, idx) => serializeQuestion(fb, idx + 1)),
  };
}

export async function getInterviewTopics(req, res, next) {
  try {
    const sessions = await InterviewSession.findAll({
      where: { student_id: req.studentProfile.id },
      include: [{ model: InterviewFeedback, as: "feedback_items" }],
      order: [
        ["started_at", "DESC"],
        ["id", "DESC"],
      ],
      limit: 15,
    });

    return res.json({
      topics: INTERVIEW_TOPICS,
      difficulties: ["beginner", "intermediate", "advanced"],
      sessions: sessions.map((s) => serializeSessionSummary(s, s.feedback_items || [])),
    });
  } catch (err) {
    return next(err);
  }
}

export async function startInterviewSession(req, res, next) {
  try {
    const {
      topic,
      difficulty = "intermediate",
      job_role_id = null,
      questions_count = 5,
    } = req.body || {};

    if (!topic || String(topic).trim().length < 2) {
      return res.status(422).json({ detail: "topic is required." });
    }
    if (!["beginner", "intermediate", "advanced"].includes(difficulty)) {
      return res.status(422).json({ detail: "Invalid difficulty level." });
    }

    let roleSkills = [];
    let companyQuestions = [];
    if (job_role_id !== null && job_role_id !== undefined) {
      const role = await JobRole.findOne({
        where: { id: Number(job_role_id), is_active: true },
      });
      if (!role) {
        return res.status(404).json({ detail: "Target job role not found." });
      }
      const reqs = await JobRequirement.findAll({
        where: { job_role_id: role.id },
        include: [{ model: Skill, as: "skill" }],
      });
      roleSkills = reqs.map((r) => r.skill?.name).filter(Boolean);

      const comps = await CompanyRequirement.findAll({ where: { job_role_id: role.id } });
      companyQuestions = comps.map((c) => ({
        company_name: c.company_name,
        role_title: c.role_title,
        sample_questions: parseJsonField(c.sample_questions, []),
      }));
    }

    const { data: qData } = await aiClient.post("/ai/interview/questions", {
      topic: String(topic).trim(),
      difficulty,
      count: Math.max(1, Math.min(10, Number(questions_count || 5))),
      role_skills: roleSkills,
      company_questions: companyQuestions,
    });

    const selected = qData.questions || [];
    const now = new Date();
    const session = await InterviewSession.create({
      student_id: req.studentProfile.id,
      job_role_id: job_role_id ? Number(job_role_id) : null,
      topic: String(topic).trim(),
      difficulty,
      questions_count: selected.length,
      overall_score: 0.0,
      status: "in_progress",
      started_at: now,
    });

    const feedbackItems = [];
    for (const q of selected) {
      feedbackItems.push(
        await InterviewFeedback.create({
          session_id: session.id,
          question_text: q.question_text,
          ideal_answer_summary: q.ideal_answer_summary,
          score: 0.0,
          created_at: now,
        })
      );
    }

    session.feedback_items = feedbackItems;
    return res.json(serializeSessionDetail(session));
  } catch (err) {
    return next(err);
  }
}

export async function getInterviewSession(req, res, next) {
  try {
    const sessionId = Number(req.params.sessionId);
    const session = await InterviewSession.findOne({
      where: { id: sessionId, student_id: req.studentProfile.id },
      include: [{ model: InterviewFeedback, as: "feedback_items" }],
    });
    if (!session) {
      return res.status(404).json({ detail: "Interview session not found." });
    }
    return res.json(serializeSessionDetail(session));
  } catch (err) {
    return next(err);
  }
}

export async function submitInterviewAnswer(req, res, next) {
  try {
    const sessionId = Number(req.params.sessionId);
    const { question_id, student_answer } = req.body || {};
    const cleaned = typeof student_answer === "string" ? student_answer.trim() : "";

    if (!question_id || cleaned.length < 3) {
      return res
        .status(422)
        .json({ detail: "question_id and student_answer (min 3 characters) are required." });
    }

    const session = await InterviewSession.findOne({
      where: { id: sessionId, student_id: req.studentProfile.id },
      include: [{ model: InterviewFeedback, as: "feedback_items" }],
    });
    if (!session) {
      return res.status(404).json({ detail: "Interview session not found." });
    }

    const items = [...(session.feedback_items || [])].sort((a, b) => a.id - b.id);
    const targetIdx = items.findIndex((fb) => fb.id === Number(question_id));
    if (targetIdx === -1) {
      return res.status(404).json({ detail: "Interview question not found in this session." });
    }

    const fb = items[targetIdx];
    const { data: evalRes } = await aiClient.post("/ai/interview/evaluate", {
      question_text: fb.question_text,
      student_answer: cleaned,
      ideal_answer_summary: fb.ideal_answer_summary || "",
    });

    fb.student_answer = cleaned;
    fb.ai_feedback = evalRes.ai_feedback;
    fb.score = evalRes.score;
    await fb.save();

    const answeredItems = items.filter(
      (item) => item.student_answer !== null && item.student_answer !== undefined
    );
    const avgScore = answeredItems.length
      ? Math.round(
          (answeredItems.reduce((sum, item) => sum + toNum(item.score), 0) /
            answeredItems.length) *
            10
        ) / 10
      : 0.0;

    session.overall_score = avgScore;
    if (answeredItems.length >= items.length) {
      session.status = "completed";
      session.completed_at = new Date();
    }
    await session.save();

    return res.json({
      question: serializeQuestion(fb, targetIdx + 1),
      session_overall_score: toNum(session.overall_score),
      session_status: session.status,
      answered_count: answeredItems.length,
      questions_count: session.questions_count,
    });
  } catch (err) {
    return next(err);
  }
}
