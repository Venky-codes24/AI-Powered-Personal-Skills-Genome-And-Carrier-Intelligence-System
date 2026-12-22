import { useEffect, useState } from "react";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  MessageSquareCode,
  Play,
  Send,
  Sparkles,
} from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import { extractApiError } from "../api/client";
import { fetchJobRoles } from "../api/genome";
import {
  fetchInterviewSession,
  fetchInterviewTopics,
  startInterviewSession,
  submitInterviewAnswer,
} from "../api/accelerator";

function scoreColor(score) {
  if (score >= 75) return "border-emerald-500/30 bg-emerald-500/15 text-emerald-200";
  if (score >= 55) return "border-amber-500/30 bg-amber-500/15 text-amber-200";
  return "border-rose-500/30 bg-rose-500/15 text-rose-200";
}

export default function InterviewPrepPage() {
  const [topics, setTopics] = useState([]);
  const [difficulties, setDifficulties] = useState(["beginner", "intermediate", "advanced"]);
  const [roles, setRoles] = useState([]);
  const [sessions, setSessions] = useState([]);

  const [selectedTopic, setSelectedTopic] = useState("Role-Targeted Mix");
  const [selectedDifficulty, setSelectedDifficulty] = useState("intermediate");
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [questionsCount, setQuestionsCount] = useState(5);

  const [activeSession, setActiveSession] = useState(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [answerText, setAnswerText] = useState("");

  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const loadMetadata = async () => {
    const [meta, roleList] = await Promise.all([fetchInterviewTopics(), fetchJobRoles()]);
    setTopics(meta.topics || []);
    if (meta.difficulties?.length) setDifficulties(meta.difficulties);
    setSessions(meta.sessions || []);
    setRoles(roleList || []);
    if (roleList?.length > 0 && !selectedRoleId) {
      setSelectedRoleId(String(roleList[0].id));
    }
  };

  useEffect(() => {
    let mounted = true;
    loadMetadata()
      .catch((err) => {
        if (mounted) {
          setError(extractApiError(err, "Failed to load AI Interview Prep workspace."));
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStartSession = async () => {
    setError("");
    setStarting(true);
    try {
      const session = await startInterviewSession({
        topic: selectedTopic,
        difficulty: selectedDifficulty,
        job_role_id:
          selectedTopic === "Role-Targeted Mix" && selectedRoleId
            ? Number(selectedRoleId)
            : null,
        questions_count: Number(questionsCount),
      });
      setActiveSession(session);
      setActiveIndex(0);
      setAnswerText("");
      await loadMetadata();
    } catch (err) {
      setError(extractApiError(err, "Unable to start interview session."));
    } finally {
      setStarting(false);
    }
  };

  const handleOpenSession = async (sessionId) => {
    setError("");
    try {
      const detail = await fetchInterviewSession(sessionId);
      setActiveSession(detail);
      const firstUnanswered = detail.questions.findIndex((q) => !q.is_answered);
      const idx = firstUnanswered >= 0 ? firstUnanswered : 0;
      setActiveIndex(idx);
      setAnswerText(detail.questions[idx]?.student_answer || "");
    } catch (err) {
      setError(extractApiError(err, "Unable to open interview session."));
    }
  };

  const handleSubmitAnswer = async (e) => {
    e.preventDefault();
    if (!activeSession) return;
    const currentQuestion = activeSession.questions[activeIndex];
    if (!currentQuestion || !answerText.trim()) return;

    setError("");
    setSubmitting(true);
    try {
      const res = await submitInterviewAnswer(activeSession.id, {
        question_id: currentQuestion.id,
        student_answer: answerText.trim(),
      });

      setActiveSession((prev) => {
        if (!prev) return prev;
        const nextQuestions = prev.questions.map((q) =>
          q.id === res.question.id ? res.question : q
        );
        return {
          ...prev,
          overall_score: res.session_overall_score,
          status: res.session_status,
          answered_count: res.answered_count,
          questions: nextQuestions,
        };
      });
      await loadMetadata();
    } catch (err) {
      setError(extractApiError(err, "Unable to evaluate your answer."));
    } finally {
      setSubmitting(false);
    }
  };

  const goToQuestion = (idx) => {
    if (!activeSession) return;
    setActiveIndex(idx);
    setAnswerText(activeSession.questions[idx]?.student_answer || "");
  };

  const currentQuestion = activeSession?.questions?.[activeIndex] || null;

  return (
    <DashboardLayout
      title="AI Technical Interview Preparation"
      subtitle="Practice role-specific Python, SQL, ML, DSA, and behavioral questions with instant AI evaluation"
    >
      {/* Session Setup Card */}
      <div className="glass-card rounded-2xl p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Interview Track
              </label>
              <select
                value={selectedTopic}
                onChange={(e) => setSelectedTopic(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
              >
                {(topics.length ? topics : ["Role-Targeted Mix", "Python", "SQL"]).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            {selectedTopic === "Role-Targeted Mix" && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Target Role
                </label>
                <select
                  value={selectedRoleId}
                  onChange={(e) => setSelectedRoleId(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Difficulty</label>
              <select
                value={selectedDifficulty}
                onChange={(e) => setSelectedDifficulty(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs capitalize text-white focus:border-indigo-500 focus:outline-none"
              >
                {difficulties.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Questions</label>
              <select
                value={questionsCount}
                onChange={(e) => setQuestionsCount(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value={3}>3 Questions (Quick)</option>
                <option value={5}>5 Questions (Standard)</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartSession}
            disabled={starting}
            className="accent-gradient inline-flex min-h-[42px] w-full shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:opacity-95 disabled:opacity-60 lg:w-auto"
          >
            <Play className="h-3.5 w-3.5" />
            {starting ? "Preparing Session..." : "Start Mock Interview"}
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && <div className="glass-card mt-6 h-56 animate-pulse rounded-2xl p-6" />}

      {!loading && (
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          {/* Left 2 Columns: Active Mock Interview Workspace */}
          <div className="space-y-6 lg:col-span-2">
            {!activeSession ? (
              <div className="glass-card rounded-2xl p-10 text-center">
                <MessageSquareCode className="mx-auto h-10 w-10 text-indigo-400" />
                <h2 className="mt-3 text-base font-semibold text-white">
                  Ready for a mock technical interview
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
                  Choose a track above and click <strong>Start Mock Interview</strong>, or select a
                  past session on the right to review AI feedback and model answers.
                </p>
              </div>
            ) : (
              <div className="glass-card rounded-2xl p-6">
                {/* Session Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo-300">
                        {activeSession.topic}
                      </span>
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                        {activeSession.difficulty}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          activeSession.status === "completed"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-sky-500/15 text-sky-300"
                        }`}
                      >
                        {activeSession.status.replace("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-400">
                      Answered {activeSession.answered_count} of {activeSession.questions_count}{" "}
                      questions
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[11px] text-slate-400">Session Score</p>
                    <p className="text-2xl font-bold text-indigo-300">
                      {activeSession.overall_score.toFixed(1)}%
                    </p>
                  </div>
                </div>

                {/* Question Stepper Pills */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {activeSession.questions.map((q, idx) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => goToQuestion(idx)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        idx === activeIndex
                          ? "bg-indigo-500 text-white"
                          : q.is_answered
                          ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                          : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      {q.is_answered && <CheckCircle2 className="h-3 w-3" />}
                      Q{q.question_number}
                    </button>
                  ))}
                </div>

                {currentQuestion && (
                  <div className="mt-6 space-y-5">
                    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                      <p className="text-[11px] font-semibold uppercase text-indigo-300">
                        Question {currentQuestion.question_number} of{" "}
                        {activeSession.questions_count}
                      </p>
                      <h3 className="mt-1.5 text-base font-semibold leading-relaxed text-white">
                        {currentQuestion.question_text}
                      </h3>
                    </div>

                    <form onSubmit={handleSubmitAnswer} className="space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <label className="font-medium text-slate-300">Your Answer</label>
                        <span className="text-[11px] text-slate-400">
                          Aim for clear explanation, complexity/trade-offs, or STAR example
                        </span>
                      </div>
                      <textarea
                        rows={5}
                        required
                        minLength={3}
                        value={answerText}
                        onChange={(e) => setAnswerText(e.target.value)}
                        placeholder="Type your interview answer here..."
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-900/70 p-3.5 text-sm leading-relaxed text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                      />

                      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={activeIndex === 0}
                            onClick={() => goToQuestion(activeIndex - 1)}
                            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40 sm:flex-initial"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                            Prev
                          </button>
                          <button
                            type="button"
                            disabled={activeIndex >= activeSession.questions.length - 1}
                            onClick={() => goToQuestion(activeIndex + 1)}
                            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40 sm:flex-initial"
                          >
                            Next
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <button
                          type="submit"
                          disabled={submitting || answerText.trim().length < 3}
                          className="accent-gradient inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 hover:opacity-95 disabled:opacity-50 sm:w-auto"
                        >
                          <Send className="h-3.5 w-3.5" />
                          {submitting
                            ? "Evaluating..."
                            : currentQuestion.is_answered
                            ? "Re-evaluate Answer"
                            : "Submit for AI Feedback"}
                        </button>
                      </div>
                    </form>

                    {/* Immediate AI Evaluation & Model Answer */}
                    {currentQuestion.is_answered && (
                      <div className="space-y-3 border-t border-slate-800 pt-4">
                        <div
                          className={`rounded-xl border p-4 text-xs ${scoreColor(
                            currentQuestion.score || 0
                          )}`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              <Sparkles className="h-4 w-4" />
                              AI Evaluation Feedback
                            </span>
                            <span className="text-sm font-bold">
                              {(currentQuestion.score ?? 0).toFixed(1)}%
                            </span>
                          </div>
                          <p className="mt-2 leading-relaxed">{currentQuestion.ai_feedback}</p>
                        </div>

                        {currentQuestion.ideal_answer_summary && (
                          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
                            <p className="flex items-center gap-1.5 font-semibold text-indigo-300">
                              <Award className="h-3.5 w-3.5" />
                              Model Answer Benchmark
                            </p>
                            <p className="mt-2 leading-relaxed text-slate-300">
                              {currentQuestion.ideal_answer_summary}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Session History */}
          <div className="glass-card rounded-2xl p-6">
            <h2 className="text-sm font-semibold text-white">Practice History</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Reopen any mock interview to resume or review feedback
            </p>

            <div className="mt-4 space-y-2.5">
              {sessions.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No interview sessions yet. Start your first mock interview!
                </p>
              ) : (
                sessions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleOpenSession(s.id)}
                    className={`w-full rounded-xl border p-3.5 text-left transition ${
                      activeSession?.id === s.id
                        ? "border-indigo-500 bg-indigo-500/15"
                        : "border-slate-800 bg-slate-900/50 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-white">{s.topic}</span>
                      <span className="shrink-0 text-xs font-bold text-indigo-300">
                        {s.overall_score.toFixed(0)}%
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                      <span className="capitalize">
                        {s.difficulty} · {s.answered_count}/{s.questions_count} answered
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {s.status === "completed" ? "Done" : "In Progress"}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
