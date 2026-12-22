import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  Compass,
  Info,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import DashboardLayout from "../components/DashboardLayout";
import { extractApiError } from "../api/client";
import {
  fetchCareerRecommendations,
  regenerateCareerRecommendations,
} from "../api/genome";

const ELIGIBILITY_STYLE = {
  ready: {
    badge: "border-emerald-500/30 bg-emerald-500/15 text-emerald-200",
    label: "Placement Ready",
  },
  near_ready: {
    badge: "border-indigo-500/30 bg-indigo-500/15 text-indigo-200",
    label: "Near Ready",
  },
  developing: {
    badge: "border-amber-500/30 bg-amber-500/15 text-amber-200",
    label: "Developing",
  },
};

export default function CareerRecommendationsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchCareerRecommendations()
      .then(setData)
      .catch((err) => setError(extractApiError(err, "Failed to load career recommendations.")))
      .finally(() => setLoading(false));
  }, []);

  const handleRegenerate = async () => {
    setError("");
    setRefreshing(true);
    try {
      const res = await regenerateCareerRecommendations();
      setData(res);
    } catch (err) {
      setError(extractApiError(err, "Could not regenerate career recommendations."));
    } finally {
      setRefreshing(false);
    }
  };

  const filteredRecommendations = useMemo(() => {
    if (!data?.recommendations) return [];
    if (filterStatus === "ALL") return data.recommendations;
    return data.recommendations.filter((r) => r.eligibility_status === filterStatus);
  }, [data, filterStatus]);

  const chartData = useMemo(() => {
    if (!data?.recommendations) return [];
    return data.recommendations.map((r) => ({
      role: r.role_title,
      match: r.match_percentage,
    }));
  }, [data]);

  return (
    <DashboardLayout
      title="Explainable Career Recommendations"
      subtitle="Transparent, evidence-backed career matches derived from your Skill Genome and portfolio"
    >
      {/* Explainability Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-indigo-300" />
          <p className="text-xs leading-relaxed text-indigo-100">
            {data?.explainability_note ||
              "Career matches combine weighted Job Requirement coverage with TF-IDF portfolio similarity and explain exact supporting evidence."}
          </p>
        </div>
        <button
          onClick={handleRegenerate}
          disabled={refreshing}
          className="accent-gradient inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 hover:opacity-95 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          {refreshing ? "Recalculating..." : "Refresh Career Matches"}
        </button>
      </div>

      {error && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && <div className="glass-card mt-6 h-56 animate-pulse rounded-2xl p-6" />}

      {!loading && data && (
        <div className="mt-6 space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Roles Evaluated</p>
                <Briefcase className="h-4 w-4 text-indigo-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-white">{data.total_roles_evaluated}</p>
              <p className="mt-1 text-[11px] text-slate-400">
                Genome Score: {data.overall_genome_score.toFixed(1)}%
              </p>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Placement Ready</p>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-emerald-300">{data.ready_count}</p>
              <p className="mt-1 text-[11px] text-slate-400">75%+ match & core criteria met</p>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Near Ready</p>
                <Sparkles className="h-4 w-4 text-indigo-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-indigo-300">{data.near_ready_count}</p>
              <p className="mt-1 text-[11px] text-slate-400">Closeable with targeted prep</p>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Developing</p>
                <Compass className="h-4 w-4 text-amber-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-amber-300">{data.developing_count}</p>
              <p className="mt-1 text-[11px] text-slate-400">Requires foundational upskilling</p>
            </div>
          </div>

          {/* Role Match Comparison Chart */}
          <div className="glass-card rounded-2xl p-6">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-sm font-semibold text-white">Role Compatibility Ranking</h2>
                <p className="text-xs text-slate-400">
                  Match percentages across all active industry career tracks
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {["ALL", "ready", "near_ready", "developing"].map((statusKey) => (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => setFilterStatus(statusKey)}
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold capitalize transition ${
                      filterStatus === statusKey
                        ? "bg-indigo-500 text-white"
                        : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    {statusKey === "ALL" ? "All Roles" : statusKey.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ left: 4, right: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="role"
                    width={108}
                    tick={{ fill: "#cbd5e1", fontSize: 10 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#334155",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="match" name="Match %" fill="#6366f1" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Explainable Career Cards */}
          <div className="space-y-4">
            {filteredRecommendations.map((rec, index) => {
              const badgeCfg = ELIGIBILITY_STYLE[rec.eligibility_status] || ELIGIBILITY_STYLE.developing;
              return (
                <div key={rec.job_role_id} className="glass-card rounded-2xl p-6">
                  <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-4 lg:flex-row lg:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-slate-300">
                          #{index + 1}
                        </span>
                        <h3 className="text-lg font-bold text-white">{rec.role_title}</h3>
                        <span
                          className={`rounded-full border px-3 py-0.5 text-[11px] font-semibold ${badgeCfg.badge}`}
                        >
                          {badgeCfg.label}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {rec.category} · Demand Index: {rec.avg_demand_index.toFixed(1)} ·{" "}
                        {rec.salary_range || "Standard Band"}
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-3 sm:flex sm:items-center sm:gap-6">
                      <div>
                        <p className="text-[11px] text-slate-400">Requirement Fit</p>
                        <p className="text-sm font-semibold text-slate-200">
                          {rec.requirement_fit_score.toFixed(1)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Portfolio TF-IDF</p>
                        <p className="text-sm font-semibold text-sky-300">
                          {rec.semantic_alignment_score.toFixed(1)}%
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] text-slate-400">Overall Match</p>
                        <p className="text-xl font-bold text-indigo-300 sm:text-2xl">
                          {rec.match_percentage.toFixed(1)}%
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Explainable Rationale */}
                  <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
                        <Award className="h-3.5 w-3.5" /> Why This Match Was Generated
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {rec.evidence_sources.map((src) => (
                          <span
                            key={src}
                            className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] uppercase text-slate-300"
                          >
                            {src.replace("_", " ")}
                          </span>
                        ))}
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-300">{rec.explanation}</p>
                  </div>

                  {/* Matching vs Missing Skills */}
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase text-emerald-300">
                        Matching Strengths ({rec.matching_skills.length})
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {rec.matching_skills.length === 0 ? (
                          <span className="text-xs text-slate-500">
                            No required skills matched yet.
                          </span>
                        ) : (
                          rec.matching_skills.map((ms) => (
                            <span
                              key={ms.skill_name}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-200"
                            >
                              {ms.validation_status === "verified" && (
                                <ShieldCheck className="h-3 w-3 text-emerald-400" />
                              )}
                              {ms.skill_name} ({ms.current_score}%)
                            </span>
                          ))
                        )}
                      </div>
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold uppercase text-amber-300">
                        Skill Gaps to Close ({rec.missing_skills.length})
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {rec.missing_skills.length === 0 ? (
                          <span className="text-xs text-emerald-300">
                            All role requirements satisfied!
                          </span>
                        ) : (
                          rec.missing_skills.map((gap) => (
                            <span
                              key={gap.skill_name}
                              className={`rounded-lg border px-2.5 py-1 text-[11px] ${
                                gap.gap_status === "missing"
                                  ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
                                  : "border-amber-500/30 bg-amber-500/10 text-amber-200"
                              }`}
                            >
                              {gap.skill_name} ({gap.current_score}/{gap.required_score}%)
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Next Actions */}
                  <div className="mt-4 flex flex-col justify-between gap-4 border-t border-slate-800 pt-4 sm:flex-row sm:items-center">
                    <ul className="space-y-1 text-xs text-slate-400">
                      {rec.improvement_actions.map((act, i) => (
                        <li key={i}>• {act}</li>
                      ))}
                    </ul>
                    <div className="flex shrink-0 gap-2">
                      <Link
                        to={`/student/skill-gaps?role_id=${rec.job_role_id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-3.5 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25"
                      >
                        Inspect Skill Gaps
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
