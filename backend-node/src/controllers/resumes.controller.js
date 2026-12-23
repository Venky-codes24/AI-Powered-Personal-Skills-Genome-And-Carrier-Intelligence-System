import fs from "fs";
import path from "path";
import FormData from "form-data";
import { Resume, ResumeAnalysis, parseJsonField, toNum } from "../models/index.js";
import { aiClient } from "../services/aiClient.js";
import { runHiddenSkillDiscoverySync } from "../services/skillSync.js";

function serializeResume(resume, analysis) {
  const parsed = parseJsonField(resume.parsed_sections, {});
  return {
    resume_id: resume.id,
    file_name: resume.file_name,
    file_type: resume.file_type,
    uploaded_at: resume.uploaded_at,
    target_role: parsed.target_role || null,
    estimated_ats_score: toNum(analysis.estimated_ats_score),
    skill_relevance_score: toNum(analysis.skill_relevance_score),
    structure_score: toNum(analysis.structure_score),
    education_score: toNum(analysis.education_score),
    project_quality_score: toNum(analysis.project_quality_score),
    keyword_score: toNum(analysis.keyword_score),
    formatting_readability_score: toNum(parsed.formatting_readability_score, 0),
    extracted_info: parsed.extracted_info || {},
    extracted_skills: parseJsonField(analysis.extracted_skills, []),
    missing_keywords: parseJsonField(analysis.missing_keywords, []),
    missing_sections: parseJsonField(analysis.missing_sections, []),
    weak_descriptions: parseJsonField(analysis.weak_descriptions, []),
    improvement_suggestions: parseJsonField(analysis.improvement_suggestions, []),
    suitable_roles: parsed.suitable_roles || [],
    scoring_disclaimer: analysis.scoring_disclaimer || "",
  };
}

export async function uploadAndAnalyzeResume(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ detail: "Please attach a PDF or DOCX resume file." });
    }

    const filePath = req.file.path;
    const ext = path.extname(req.file.originalname || "").toLowerCase().replace(".", "");
    const form = new FormData();
    form.append("file", fs.createReadStream(filePath), {
      filename: req.file.originalname,
      contentType: req.file.mimetype,
    });
    if (req.body?.target_role) {
      form.append("target_role", String(req.body.target_role));
    }

    let evalResult;
    try {
      const { data } = await aiClient.post("/ai/resume/analyze", form, {
        headers: form.getHeaders(),
        timeout: 30000,
      });
      evalResult = data;
    } catch (aiErr) {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      const status = aiErr?.response?.status || 502;
      const detail =
        aiErr?.response?.data?.detail || "AI Resume Analyzer service is unavailable.";
      return res.status(status).json({ detail });
    }

    const now = new Date();
    await Resume.update(
      { is_primary: false },
      { where: { student_id: req.studentProfile.id } }
    );

    const resume = await Resume.create({
      student_id: req.studentProfile.id,
      file_name: req.file.originalname,
      file_path: filePath,
      file_type: ext,
      file_size_bytes: req.file.size,
      raw_text: evalResult.raw_text,
      parsed_sections: {
        target_role: evalResult.target_role,
        formatting_readability_score: evalResult.formatting_readability_score,
        extracted_info: evalResult.extracted_info,
        suitable_roles: evalResult.suitable_roles,
      },
      is_primary: true,
      uploaded_at: now,
    });

    const analysis = await ResumeAnalysis.create({
      resume_id: resume.id,
      estimated_ats_score: evalResult.estimated_ats_score,
      skill_relevance_score: evalResult.skill_relevance_score,
      structure_score: evalResult.structure_score,
      education_score: evalResult.education_score,
      project_quality_score: evalResult.project_quality_score,
      keyword_score: evalResult.keyword_score,
      extracted_skills: evalResult.extracted_skills,
      missing_keywords: evalResult.missing_keywords,
      missing_sections: evalResult.missing_sections,
      weak_descriptions: evalResult.weak_descriptions,
      improvement_suggestions: evalResult.improvement_suggestions,
      scoring_disclaimer: evalResult.scoring_disclaimer,
      analyzed_at: now,
    });

    await runHiddenSkillDiscoverySync(req.studentProfile.id);

    return res.status(201).json(serializeResume(resume, analysis));
  } catch (err) {
    return next(err);
  }
}

export async function getLatestResume(req, res, next) {
  try {
    const resume = await Resume.findOne({
      where: { student_id: req.studentProfile.id },
      include: [{ model: ResumeAnalysis, as: "analysis" }],
      order: [["uploaded_at", "DESC"]],
    });
    if (!resume || !resume.analysis) {
      return res.json(null);
    }
    return res.json(serializeResume(resume, resume.analysis));
  } catch (err) {
    return next(err);
  }
}

export async function downloadResumeReport(req, res, next) {
  try {
    const resumeId = Number(req.params.resumeId);
    const resume = await Resume.findOne({
      where: { id: resumeId, student_id: req.studentProfile.id },
      include: [{ model: ResumeAnalysis, as: "analysis" }],
    });
    if (!resume || !resume.analysis) {
      return res.status(404).json({ detail: "Resume analysis not found." });
    }

    const a = resume.analysis;
    const parsed = parseJsonField(resume.parsed_sections, {});
    const extracted = parseJsonField(a.extracted_skills, []);
    const missingKw = parseJsonField(a.missing_keywords, []);
    const missingSec = parseJsonField(a.missing_sections, []);
    const suggestions = parseJsonField(a.improvement_suggestions, []);

    const lines = [
      "# AI Resume Improvement Report",
      `File: ${resume.file_name}`,
      `Target Role Evaluated: ${parsed.target_role || "General"}`,
      `Estimated ATS-Style Score: ${toNum(a.estimated_ats_score).toFixed(1)} / 100`,
      "",
      `NOTE: ${a.scoring_disclaimer}`,
      "",
      "## Score Breakdown",
      `- Skill Relevance: ${toNum(a.skill_relevance_score).toFixed(1)}%`,
      `- Role Keyword Alignment: ${toNum(a.keyword_score).toFixed(1)}%`,
      `- Project Impact Quality: ${toNum(a.project_quality_score).toFixed(1)}%`,
      `- Section Structure: ${toNum(a.structure_score).toFixed(1)}%`,
      `- Education Details: ${toNum(a.education_score).toFixed(1)}%`,
      "",
      "## Extracted Skills",
      extracted.join(", ") || "None detected",
      "",
      "## Missing Keywords for Target Role",
      missingKw.join(", ") || "None",
      "",
      "## Missing Resume Sections",
      missingSec.join(", ") || "All core sections detected",
      "",
      "## Actionable Improvement Suggestions",
      ...suggestions.map((s) => `- ${s}`),
    ];

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="resume_report_${resume.id}.md"`
    );
    return res.send(lines.join("\n"));
  } catch (err) {
    return next(err);
  }
}
