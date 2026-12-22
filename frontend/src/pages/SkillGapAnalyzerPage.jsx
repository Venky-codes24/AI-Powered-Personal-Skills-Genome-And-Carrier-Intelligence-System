import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Info,
  RefreshCw,
  TrendingUp,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import DashboardLayout from "../components/DashboardLayout";
import { extractApiError } from "../api/client";
import {
  fetchIndustryDemand,
  fetchJobRoles,
  fetchSkillGaps,
  refreshSkillGaps,
} from "../api/genome";

const GAP_STYLE = {
  met: "border-emerald-500/30 bg-emerald-500/15 text-emerald-200",
  weak: "border-amber-500/30 bg-amber-500/15 text-amber-200",
  missing: "border-rose-500/30 bg-rose-500/15 text-rose-200",
};

const PRIORITY_STYLE = {
  high: "bg-rose-500/20 text-rose-300",
  medium: "bg-amber-500/20 text-amber-300",
  low: "bg-slate-800 text-slate-300",
};

export default function SkillGapAnalyzerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialRoleParam = searchParams.get("role_id");

  const [activeTab, setActiveTab] = useState("gaps");
  const [roles, setRoles] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState(
    initialRoleParam ? Number(initialRoleParam) : ""
  );
  const [gapData, setGapData] = useState(null);
  const [demandData, setDemandData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    const roleParam = initialRoleParam ? Number(initialRoleParam) : null;
    async function loadInitial() {
      try {
        const [rolesRes, gapRes, demandRes] = await Promise.all([
          fetchJobRoles(),
          fetchSkillGaps(roleParam),
          fetchIndustryDemand(),
        ]);
        if (!mounted) return;
        setRoles(rolesRes);
        setGapData(gapRes);
        setDemandData(demandRes);
        if (gapRes?.role?.id) {
          setSelectedRoleId(gapRes.role.id);
        }
      } catch (err) {
        if (mounted) {
          setError(extractApiError(err, "Failed to load Skill Gap & Industry Demand data."));
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadInitial();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRoleChange = async (newRoleId) => {
    const idNum = Number(newRoleId);
    setSelectedRoleId(idNum);
    setSearchParams({ role_id: String(idNum) });
    setAnalyzing(true);
    setError("");
    try {
      const res = await fetchSkillGaps(idNum);
      setGapData(res);
    } catch (err) {
      setError(extractApiError(err, "Failed to analyze selected role."));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleRefresh = async () => {
    setAnalyzing(true);
    setError("");
    try {
      const [gapRes, demandRes] = await Promise.all([
        refreshSkillGaps(selectedRoleId || null),
        fetchIndustryDemand(),
      ]);
      setGapData(gapRes);
      setDemandData(demandRes);
    } catch (err) {
      setError(extractApiError(err, "Failed to refresh skill gap analysis."));
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <DashboardLayout
      title="Skill Gap & Industry Demand Analyzer"
      subtitle="Benchmark your Skill Genome against target job roles and live industry demand metrics"
    >
      {/* Tab Switcher + Controls */}
      <div className="glass-card flex flex-col justify-between gap-4 rounded-2xl p-5 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("gaps")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === "gaps"
                ? "accent-gradient text-white shadow-lg shadow-indigo-600/20"
                : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            Role Skill Gap Analysis
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("demand")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === "demand"
                ? "accent-gradient text-white shadow-lg shadow-indigo-600/20"
                : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Industry Demand Analyzer
          </button>
        </div>

        <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          {activeTab === "gaps" && roles.length > 0 && (
            <select
              value={selectedRoleId}
              onChange={(e) => handleRoleChange(e.target.value)}
              className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none sm:w-auto"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} (Demand: {r.avg_demand_index.toFixed(0)}%)
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handleRefresh}
            disabled={analyzing}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-4 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 disabled:opacity-60 sm:w-auto"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${analyzing ? "animate-spin" : ""}`} />
            {analyzing ? "Analyzing..." : "Re-run Analysis"}
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && <div className="glass-card mt-6 h-60 animate-pulse rounded-2xl p-6" />}

      {/* TAB 1: ROLE SKILL GAP ANALYSIS */}
      {!loading && activeTab === "gaps" && gapData && (
        <div className="mt-6 space-y-6">
          {/* Role Overview & KPIs */}
          <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
            <div className="glass-card rounded-2xl p-5">
              <p className="text-xs text-slate-400">Role Readiness</p>
              <p className="mt-2 text-2xl font-bold text-white">
                {gapData.overall_readiness_pct.toFixed(1)}%
              </p>
              <p className="mt-1 text-[11px] text-indigo-300">{gapData.role.title}</p>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Skills Met</p>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-emerald-300">
                {gapData.met_count} / {gapData.total_required_skills}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                {gapData.mandatory_met_count} of {gapData.mandatory_total_count} mandatory met
              </p>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Weak / Needs Boost</p>
                <AlertTriangle className="h-4 w-4 text-amber-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-amber-300">{gapData.weak_count}</p>
              <p className="mt-1 text-[11px] text-slate-400">
                Present in genome below target threshold
              </p>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Missing Skills</p>
                <XCircle className="h-4 w-4 text-rose-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-rose-300">{gapData.missing_count}</p>
              <p className="mt-1 text-[11px] text-slate-400">
                Salary Band: {gapData.role.salary_range || "Industry Standard"}
              </p>
            </div>
          </div>

          {/* Comparison BarChart */}
          <div className="glass-card rounded-2xl p-6">
            <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Skill Score vs Role Threshold — {gapData.role.title}
                </h2>
                <p className="text-xs text-slate-400">{gapData.role.description}</p>
              </div>
              <Link
                to="/student/careers"
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-300 hover:underline"
              >
                View Career Matches <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={gapData.comparison_chart} margin={{ bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="skill"
                    tick={{ fill: "#94a3b8", fontSize: 11 }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                  />
                  <YAxis domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#334155",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar dataKey="yours" name="Your Genome Score" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  <Bar
                    dataKey="required"
                    name="Role Required Score"
                    fill="#334155"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Prioritized Gap Breakdown Cards */}
          <div className="grid gap-4 md:grid-cols-2">
            {gapData.gaps.map((g) => (
              <div key={g.skill_id} className="glass-card rounded-2xl p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-white">{g.skill_name}</h3>
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] uppercase text-slate-300">
                        {g.importance}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          PRIORITY_STYLE[g.priority] || PRIORITY_STYLE.low
                        }`}
                      >
                        {g.priority} priority
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {g.category} · Target: {g.minimum_proficiency} ({g.required_score}%)
                    </p>
                  </div>

                  <span
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold uppercase ${
                      GAP_STYLE[g.gap_status] || GAP_STYLE.missing
                    }`}
                  >
                    {g.gap_status}
                  </span>
                </div>

                <div className="mt-4">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">
                      Your Score: <strong className="text-white">{g.current_score.toFixed(0)}%</strong>
                    </span>
                    <span className="text-slate-400">
                      {g.deficit > 0 ? (
                        <strong className="text-amber-300">-{g.deficit.toFixed(0)} pts deficit</strong>
                      ) : (
                        <strong className="text-emerald-300">Requirement satisfied</strong>
                      )}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full ${
                        g.gap_status === "met"
                          ? "bg-emerald-500"
                          : g.gap_status === "weak"
                          ? "bg-amber-500"
                          : "bg-rose-500"
                      }`}
                      style={{ width: `${Math.min(100, (g.current_score / g.required_score) * 100)}%` }}
                    />
                  </div>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-300">
                  {g.actionable_suggestion}
                </p>

                {g.recommended_resources.length > 0 && g.gap_status !== "met" && (
                  <div className="mt-3 space-y-1.5 border-t border-slate-800 pt-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-300">
                      <BookOpen className="h-3.5 w-3.5" /> Recommended Resources
                    </p>
                    {g.recommended_resources.map((res) => (
                      <a
                        key={res.id}
                        href={res.url || "#"}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-[11px] text-slate-200 hover:border-indigo-500/40"
                      >
                        <span className="truncate pr-2">
                          {res.title} · <span className="text-slate-400">{res.estimated_hours}h</span>
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-indigo-400" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: INDUSTRY DEMAND ANALYZER */}
      {!loading && activeTab === "demand" && demandData && (
        <div className="mt-6 space-y-6">
          <div className="flex items-start gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4 text-xs text-sky-100">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
            <div>
              <span className="font-semibold">
                High-Demand Skill Coverage: {demandData.market_coverage_pct.toFixed(1)}%
              </span>{" "}
              — {demandData.dataset_note}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="glass-card rounded-2xl p-6">
              <h2 className="text-sm font-semibold text-white">
                Market Domain Demand vs Your Genome
              </h2>
              <p className="text-xs text-slate-400">
                Average industry relevance per engineering domain compared against your score
              </p>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={demandData.category_comparison} margin={{ bottom: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="short_label"
                      tick={{ fill: "#94a3b8", fontSize: 10 }}
                      interval={0}
                      angle={-15}
                      textAnchor="end"
                    />
                    <YAxis domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        borderColor: "#334155",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Bar
                      dataKey="market_demand_score"
                      name="Industry Demand"
                      fill="#0ea5e9"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="student_score"
                      name="Your Avg Score"
                      fill="#8b5cf6"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card rounded-2xl p-6">
              <h2 className="text-sm font-semibold text-white">High-Demand Industry Roles</h2>
              <p className="text-xs text-slate-400">
                Ranked by demand index alongside your current role match
              </p>
              <div className="mt-4 space-y-2.5">
                {demandData.top_roles.map((r) => (
                  <div
                    key={r.role_id}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 p-3.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">{r.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Demand: {r.avg_demand_index.toFixed(1)} · {r.salary_range || "Market Band"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-indigo-300">
                        {r.student_match_pct.toFixed(1)}% match
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("gaps");
                          handleRoleChange(r.role_id);
                        }}
                        className="mt-0.5 text-[11px] text-sky-400 hover:underline"
                      >
                        Inspect gaps →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-6">
            <h2 className="text-sm font-semibold text-white">
              Most Requested Skills Across Industry Roles
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                    <th className="py-2.5 pr-4">Skill</th>
                    <th className="py-2.5 pr-4">Category</th>
                    <th className="py-2.5 pr-4">Roles Requiring</th>
                    <th className="py-2.5 pr-4">Demand Index</th>
                    <th className="py-2.5 pr-4">Your Score</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {demandData.top_skills.map((sk) => (
                    <tr key={sk.skill_id} className="hover:bg-slate-900/40">
                      <td className="py-3 pr-4 font-semibold text-white">{sk.skill_name}</td>
                      <td className="py-3 pr-4 text-slate-400">{sk.category}</td>
                      <td className="py-3 pr-4 text-slate-300">{sk.role_frequency} roles</td>
                      <td className="py-3 pr-4 text-sky-300">
                        {sk.industry_relevance_score.toFixed(0)} / 100
                      </td>
                      <td className="py-3 pr-4 font-medium text-white">
                        {sk.student_score.toFixed(0)}%
                      </td>
                      <td className="py-3">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            sk.status_label === "strong"
                              ? "bg-emerald-500/15 text-emerald-300"
                              : sk.status_label === "developing"
                              ? "bg-amber-500/15 text-amber-300"
                              : "bg-rose-500/15 text-rose-300"
                          }`}
                        >
                          {sk.status_label}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
