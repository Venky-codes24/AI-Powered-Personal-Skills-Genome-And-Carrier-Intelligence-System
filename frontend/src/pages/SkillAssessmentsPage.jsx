import { useEffect, useState } from "react";
import { AlertCircle, Award, CheckCircle2, Clock, PlayCircle, XCircle } from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import { extractApiError } from "../api/client";
import {
  fetchAssessmentDetail,
  fetchAssessments,
  generateDynamicAssessment,
  submitAssessment,
} from "../api/analysis";

export default function SkillAssessmentsPage() {
  const [assessments, setAssessments] = useState([]);
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [answers, setAnswers] = useState({});
  const [startedAt, setStartedAt] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [customSkill, setCustomSkill] = useState("Python");
  const [customDifficulty, setCustomDifficulty] = useState("intermediate");
  const [error, setError] = useState("");

  const loadList = async () => {
    try {
      const list = await fetchAssessments();
      setAssessments(list);
    } catch (err) {
      setError(extractApiError(err, "Unable to load assessments."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
  }, []);

  const handleStart = async (id) => {
    setError("");
    setResult(null);
    try {
      const detail = await fetchAssessmentDetail(id);
      setActiveAssessment(detail);
      setAnswers({});
      setStartedAt(Date.now());
    } catch (err) {
      setError(extractApiError(err, "Could not start assessment."));
    }
  };

  const handleGenerateCustom = async (e) => {
    e.preventDefault();
    setError("");
    setResult(null);
    setGenerating(true);
    try {
      const detail = await generateDynamicAssessment({
        skill_name: customSkill,
        difficulty: customDifficulty,
        count: 3,
      });
      setActiveAssessment(detail);
      setAnswers({});
      setStartedAt(Date.now());
      await loadList();
    } catch (err) {
      setError(extractApiError(err, "Could not generate skill assessment."));
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeAssessment) return;
    setSubmitting(true);
    setError("");
    try {
      const elapsed = startedAt ? Math.round((Date.now() - startedAt) / 1000) : null;
      const res = await submitAssessment(activeAssessment.id, {
        answers,
        time_taken_seconds: elapsed,
      });
      setResult(res);
      setActiveAssessment(null);
      await loadList();
    } catch (err) {
      setError(extractApiError(err, "Failed to submit assessment."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="AI-Based Skill Validation Assessments"
      subtitle="Verify technical proficiency and compare self-reported vs assessment-validated levels"
    >
      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      {/* Result View */}
      {result && (
        <div className="glass-card mb-6 rounded-2xl p-6">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-center">
            <div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  result.passed
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-amber-500/15 text-amber-300"
                }`}
              >
                <Award className="h-3.5 w-3.5" />
                {result.passed ? "Skill Validated" : "Needs Further Practice"}
              </span>
              <h2 className="mt-2 text-lg font-bold text-white">{result.assessment_title}</h2>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-3xl font-bold text-white">{result.percentage.toFixed(1)}%</p>
              <p className="text-xs text-slate-400">
                {result.score_obtained} / {result.max_score} marks
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
              <p className="text-[11px] text-slate-400">Self-Reported Level</p>
              <p className="mt-1 text-sm font-semibold capitalize text-white">
                {result.self_reported_level}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
              <p className="text-[11px] text-slate-400">Assessment Validated Level</p>
              <p className="mt-1 text-sm font-semibold capitalize text-indigo-300">
                {result.validated_level}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
              <p className="text-[11px] text-slate-400">Confidence Score</p>
              <p className="mt-1 text-sm font-semibold text-emerald-300">
                {result.confidence_level}%
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-2">
            <h3 className="text-xs font-semibold uppercase text-slate-400">
              Improvement Suggestions
            </h3>
            {result.improvement_suggestions.map((s, idx) => (
              <p key={idx} className="rounded-xl border border-slate-800 bg-slate-900/40 p-3 text-xs text-slate-300">
                {s}
              </p>
            ))}
          </div>

          <div className="mt-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase text-slate-400">Question Review</h3>
            {result.question_feedback.map((qf) => (
              <div
                key={qf.question_id}
                className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-white">{qf.prompt}</p>
                  {qf.is_correct ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                  )}
                </div>
                <p className="mt-2 text-slate-400">
                  Your answer: <span className="text-slate-200">{qf.submitted_answer || "Unanswered"}</span> ·
                  Correct: <span className="text-emerald-300">{qf.correct_answer}</span>
                </p>
                {qf.explanation && <p className="mt-1 text-indigo-200">{qf.explanation}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Quiz Runner */}
      {activeAssessment && (
        <form onSubmit={handleSubmit} className="glass-card rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-bold text-white">{activeAssessment.title}</h2>
              <p className="text-xs text-slate-400">
                Skill: {activeAssessment.skill_name || "General"} · Passing:{" "}
                {activeAssessment.passing_score}%
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveAssessment(null)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
          </div>

          <div className="mt-6 space-y-6">
            {activeAssessment.questions.map((q, idx) => (
              <div key={q.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    Question {idx + 1} · {q.question_type.toUpperCase()} ({q.difficulty})
                  </span>
                  <span>{q.marks} marks</span>
                </div>
                <p className="mt-2 text-sm font-medium text-white">{q.prompt}</p>
                <div className="mt-4 space-y-2">
                  {q.options.map((opt) => (
                    <label
                      key={opt}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 text-xs transition ${
                        answers[q.id] === opt
                          ? "border-indigo-500 bg-indigo-500/15 text-white"
                          : "border-slate-800 bg-slate-950/40 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`q-${q.id}`}
                        value={opt}
                        checked={answers[q.id] === opt}
                        onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                        className="accent-indigo-500"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="accent-gradient mt-6 min-h-[44px] w-full rounded-xl px-6 py-2.5 text-sm font-semibold text-white sm:w-auto"
          >
            {submitting ? "Grading Assessment..." : "Submit & Validate Skill"}
          </button>
        </form>
      )}

      {/* Assessment Catalog */}
      {!activeAssessment && (
        <div className="space-y-6">
          <form
            onSubmit={handleGenerateCustom}
            className="glass-card flex flex-col justify-between gap-3 rounded-2xl p-5 sm:flex-row sm:items-end"
          >
            <div className="grid flex-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Skill Track
                </label>
                <select
                  value={customSkill}
                  onChange={(e) => setCustomSkill(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value="Python">Python</option>
                  <option value="SQL">SQL</option>
                  <option value="Machine Learning">Machine Learning</option>
                  <option value="React">React</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Difficulty
                </label>
                <select
                  value={customDifficulty}
                  onChange={(e) => setCustomDifficulty(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              disabled={generating}
              className="accent-gradient inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              <PlayCircle className="h-3.5 w-3.5" />
              {generating ? "Generating..." : "Generate Custom Quiz"}
            </button>
          </form>

          <div className="grid gap-4 md:grid-cols-2">
          {loading
            ? [1, 2].map((n) => <div key={n} className="glass-card h-40 animate-pulse rounded-2xl" />)
            : assessments.map((a) => (
                <div key={a.id} className="glass-card flex flex-col justify-between rounded-2xl p-6">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded-md bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-indigo-300">
                        {a.difficulty}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock className="h-3.5 w-3.5" /> {a.duration_minutes} mins ·{" "}
                        {a.question_count} Qs
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-semibold text-white">{a.title}</h3>
                    <p className="mt-1.5 text-xs text-slate-400">{a.description}</p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
                    {a.last_attempt_percentage !== null ? (
                      <div className="text-xs">
                        <span className="text-slate-400">Last score: </span>
                        <span className="font-semibold text-emerald-300">
                          {a.last_attempt_percentage}% ({a.last_validated_level})
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">Not attempted yet</span>
                    )}

                    <button
                      onClick={() => handleStart(a.id)}
                      className="accent-gradient inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white sm:w-auto"
                    >
                      <PlayCircle className="h-3.5 w-3.5" />
                      {a.last_attempt_percentage !== null ? "Retake" : "Start Assessment"}
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
