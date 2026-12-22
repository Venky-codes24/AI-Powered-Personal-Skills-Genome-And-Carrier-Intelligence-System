import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Compass,
  ExternalLink,
  RefreshCw,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import { extractApiError } from "../api/client";
import { fetchJobRoles } from "../api/genome";
import {
  deleteRoadmap,
  fetchMyRoadmaps,
  generateRoadmap,
  toggleRoadmapStep,
} from "../api/accelerator";

const PRIORITY_STYLE = {
  high: "bg-rose-500/20 text-rose-300",
  medium: "bg-amber-500/20 text-amber-300",
  low: "bg-slate-800 text-slate-300",
};

const GAP_BADGE = {
  missing: "border-rose-500/30 bg-rose-500/15 text-rose-200",
  weak: "border-amber-500/30 bg-amber-500/15 text-amber-200",
  verification: "border-indigo-500/30 bg-indigo-500/15 text-indigo-200",
};

export default function LearningRoadmapPage() {
  const [roles, setRoles] = useState([]);
  const [roadmaps, setRoadmaps] = useState([]);
  const [activeRoadmap, setActiveRoadmap] = useState(null);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [weeklyHours, setWeeklyHours] = useState(10);
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [togglingStepId, setTogglingStepId] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [rolesRes, rmRes] = await Promise.all([fetchJobRoles(), fetchMyRoadmaps()]);
        if (!mounted) return;
        setRoles(rolesRes);
        setRoadmaps(rmRes.roadmaps || []);
        setActiveRoadmap(rmRes.active_roadmap || null);
        if (rmRes.active_roadmap?.job_role_id) {
          setSelectedRoleId(String(rmRes.active_roadmap.job_role_id));
        } else if (rolesRes.length > 0) {
          setSelectedRoleId(String(rolesRes[0].id));
        }
      } catch (err) {
        if (mounted) {
          setError(extractApiError(err, "Failed to load Personalized Learning Roadmap."));
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  const handleGenerate = async () => {
    setError("");
    setGenerating(true);
    try {
      const updated = await generateRoadmap({
        role_id: selectedRoleId ? Number(selectedRoleId) : null,
        weekly_hours: Number(weeklyHours),
      });
      setActiveRoadmap(updated);
      setRoadmaps((prev) => {
        const filtered = prev.filter((r) => r.id !== updated.id);
        return [updated, ...filtered];
      });
    } catch (err) {
      setError(extractApiError(err, "Unable to generate learning roadmap."));
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleStep = async (step) => {
    if (!activeRoadmap) return;
    setError("");
    setTogglingStepId(step.step_id);
    try {
      const updated = await toggleRoadmapStep(
        activeRoadmap.id,
        step.step_id,
        !step.completed
      );
      setActiveRoadmap(updated);
      setRoadmaps((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch (err) {
      setError(extractApiError(err, "Unable to update milestone status."));
    } finally {
      setTogglingStepId(null);
    }
  };

  const handleDeleteRoadmap = async (id) => {
    setError("");
    try {
      await deleteRoadmap(id);
      const remaining = roadmaps.filter((r) => r.id !== id);
      setRoadmaps(remaining);
      setActiveRoadmap(remaining[0] || null);
    } catch (err) {
      setError(extractApiError(err, "Unable to delete roadmap."));
    }
  };

  const filteredSteps = useMemo(() => {
    const steps = activeRoadmap?.roadmap_steps || [];
    if (statusFilter === "pending") return steps.filter((s) => !s.completed);
    if (statusFilter === "completed") return steps.filter((s) => s.completed);
    return steps;
  }, [activeRoadmap, statusFilter]);

  const estimatedWeeks = activeRoadmap
    ? Math.max(1, Math.ceil(activeRoadmap.total_estimated_hours / Math.max(weeklyHours, 1)))
    : 0;

  return (
    <DashboardLayout
      title="Personalized Learning Roadmap"
      subtitle="Structured weekly milestones built directly from your Skill Gaps, resources, and target role"
    >
      {/* Controls Banner */}
      <div className="glass-card flex flex-col justify-between gap-4 rounded-2xl p-5 lg:flex-row lg:items-center">
        <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-center">
          <div className="w-full sm:w-auto">
            <label className="mb-1 block text-[11px] font-medium text-slate-400">Target Role</label>
            <select
              value={selectedRoleId}
              onChange={(e) => setSelectedRoleId(e.target.value)}
              className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none sm:w-auto"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-auto">
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Study Pace
            </label>
            <select
              value={weeklyHours}
              onChange={(e) => setWeeklyHours(Number(e.target.value))}
              className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none sm:w-auto"
            >
              <option value={5}>5 hrs / week</option>
              <option value={10}>10 hrs / week</option>
              <option value={15}>15 hrs / week</option>
              <option value={20}>20 hrs / week</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={generating}
          className="accent-gradient inline-flex min-h-[42px] w-full shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:opacity-95 disabled:opacity-60 lg:w-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${generating ? "animate-spin" : ""}`} />
          {generating ? "Generating Roadmap..." : "Generate / Refresh Roadmap"}
        </button>
      </div>

      {error && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Saved Roadmaps Switcher */}
      {roadmaps.length > 1 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-slate-400">Saved Roadmaps:</span>
          {roadmaps.map((rm) => (
            <button
              key={rm.id}
              type="button"
              onClick={() => {
                setActiveRoadmap(rm);
                if (rm.job_role_id) setSelectedRoleId(String(rm.job_role_id));
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeRoadmap?.id === rm.id
                  ? "bg-indigo-500 text-white"
                  : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              {rm.target_role_name} ({rm.completion_percentage.toFixed(0)}%)
            </button>
          ))}
        </div>
      )}

      {loading && <div className="glass-card mt-6 h-56 animate-pulse rounded-2xl p-6" />}

      {!loading && !activeRoadmap && (
        <div className="glass-card mt-6 rounded-2xl p-10 text-center">
          <Compass className="mx-auto h-10 w-10 text-indigo-400" />
          <h2 className="mt-3 text-base font-semibold text-white">No learning roadmap yet</h2>
          <p className="mt-1 text-xs text-slate-400">
            Select a target career role above and click Generate / Refresh Roadmap.
          </p>
        </div>
      )}

      {!loading && activeRoadmap && (
        <div className="mt-6 space-y-6">
          {/* KPI Summary */}
          <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Roadmap Progress</p>
                <Sparkles className="h-4 w-4 text-indigo-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-white">
                {activeRoadmap.completion_percentage.toFixed(0)}%
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all"
                  style={{ width: `${Math.min(100, activeRoadmap.completion_percentage)}%` }}
                />
              </div>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Milestones Completed</p>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-emerald-300">
                {activeRoadmap.completed_steps} / {activeRoadmap.total_steps}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Click any milestone below to update
              </p>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Estimated Effort</p>
                <Clock className="h-4 w-4 text-sky-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-white">
                {activeRoadmap.total_estimated_hours} hrs
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                ~{estimatedWeeks} week(s) at {weeklyHours}h/week
              </p>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Target Role</p>
                <Target className="h-4 w-4 text-violet-400" />
              </div>
              <p className="mt-2 truncate text-base font-bold text-white">
                {activeRoadmap.target_role_name}
              </p>
              <div className="mt-2 flex items-center justify-between text-[11px]">
                <Link
                  to={`/student/skill-gaps?role_id=${activeRoadmap.job_role_id || ""}`}
                  className="inline-flex items-center gap-1 text-indigo-300 hover:underline"
                >
                  Inspect Skill Gaps <ArrowRight className="h-3 w-3" />
                </Link>
                {roadmaps.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteRoadmap(activeRoadmap.id)}
                    className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300"
                    title="Delete this roadmap"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-white">{activeRoadmap.title}</h2>
            <div className="flex gap-2">
              {[
                { key: "ALL", label: "All Milestones" },
                { key: "pending", label: "Pending" },
                { key: "completed", label: "Completed" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    statusFilter === tab.key
                      ? "bg-indigo-500 text-white"
                      : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Milestone List */}
          <div className="space-y-4">
            {filteredSteps.map((step) => {
              const busy = togglingStepId === step.step_id;
              return (
                <div
                  key={step.step_id}
                  className={`glass-card rounded-2xl p-5 transition ${
                    step.completed ? "border-emerald-500/30 bg-emerald-950/10" : ""
                  }`}
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="flex items-start gap-3.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleStep(step)}
                        aria-label={
                          step.completed ? "Mark milestone incomplete" : "Mark milestone complete"
                        }
                        className="mt-0.5 shrink-0 text-slate-400 transition hover:text-emerald-400 disabled:opacity-50"
                      >
                        {step.completed ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                            {step.phase_label}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              GAP_BADGE[step.gap_status] || GAP_BADGE.verification
                            }`}
                          >
                            {step.gap_status}
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              PRIORITY_STYLE[step.priority] || PRIORITY_STYLE.medium
                            }`}
                          >
                            {step.priority} priority
                          </span>
                        </div>

                        <h3
                          className={`mt-2 text-base font-semibold ${
                            step.completed ? "text-emerald-200 line-through" : "text-white"
                          }`}
                        >
                          {step.title}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-slate-300">
                          {step.objective}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3 self-end sm:self-start">
                      <span className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/70 px-2.5 py-1 text-[11px] text-slate-300">
                        <Clock className="h-3 w-3 text-sky-400" />
                        {step.estimated_hours}h
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleStep(step)}
                        className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                          step.completed
                            ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                            : "border border-indigo-500/40 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25"
                        }`}
                      >
                        {busy ? "Saving..." : step.completed ? "Completed" : "Mark Done"}
                      </button>
                    </div>
                  </div>

                  {step.resources?.length > 0 && (
                    <div className="mt-4 grid gap-2 border-t border-slate-800/80 pt-3 sm:grid-cols-2">
                      {step.resources.map((res) => (
                        <a
                          key={res.id}
                          href={res.url || "#"}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs text-slate-200 transition hover:border-indigo-500/40"
                        >
                          <div className="flex min-w-0 items-center gap-2 pr-2">
                            <BookOpen className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                            <span className="truncate">
                              {res.title} ·{" "}
                              <span className="text-slate-400">{res.estimated_hours}h</span>
                            </span>
                          </div>
                          <ExternalLink className="h-3 w-3 shrink-0 text-indigo-400" />
                        </a>
                      ))}
                    </div>
                  )}

                  {step.gap_status === "verification" && (
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-800/80 pt-3">
                      <Link
                        to="/student/assessments"
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-[11px] font-semibold text-indigo-300 hover:bg-indigo-500/20"
                      >
                        Open Skill Assessments <ArrowRight className="h-3 w-3" />
                      </Link>
                      <Link
                        to="/student/interview"
                        className="inline-flex items-center gap-1 rounded-lg border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 text-[11px] font-semibold text-violet-300 hover:bg-violet-500/20"
                      >
                        Open AI Interview Prep <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
