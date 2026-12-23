import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Database,
  Info,
  Layers,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import DashboardLayout from "../components/DashboardLayout";
import { extractApiError } from "../api/client";
import { fetchSkillGenome, recalculateSkillGenome } from "../api/genome";

const STATUS_BADGE = {
  verified: "border-emerald-500/30 bg-emerald-500/15 text-emerald-200",
  partially_verified: "border-sky-500/30 bg-sky-500/15 text-sky-200",
  inferred: "border-violet-500/30 bg-violet-500/15 text-violet-200",
  self_reported: "border-slate-700 bg-slate-800/80 text-slate-300",
};

export default function SkillGenomePage() {
  const [genome, setGenome] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const [error, setError] = useState("");

  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [onlyHidden, setOnlyHidden] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSkill, setSelectedSkill] = useState(null);

  useEffect(() => {
    fetchSkillGenome()
      .then((res) => {
        setGenome(res);
        if (res?.skills?.length > 0) {
          setSelectedSkill(res.skills[0]);
        }
      })
      .catch((err) => setError(extractApiError(err, "Failed to load Personal Skill Genome.")))
      .finally(() => setLoading(false));
  }, []);

  const handleRecalculate = async () => {
    setError("");
    setRecalculating(true);
    try {
      const res = await recalculateSkillGenome();
      setGenome(res);
      if (res?.skills?.length > 0) {
        const match = selectedSkill
          ? res.skills.find((s) => s.student_skill_id === selectedSkill.student_skill_id)
          : null;
        setSelectedSkill(match || res.skills[0]);
      }
    } catch (err) {
      setError(extractApiError(err, "Failed to recalculate Skill Genome."));
    } finally {
      setRecalculating(false);
    }
  };

  const filteredSkills = useMemo(() => {
    if (!genome?.skills) return [];
    return genome.skills.filter((sk) => {
      if (categoryFilter !== "ALL" && sk.category !== categoryFilter) return false;
      if (statusFilter !== "ALL" && sk.validation_status !== statusFilter) return false;
      if (onlyHidden && !sk.is_hidden_skill) return false;
      if (
        searchTerm.trim() &&
        !sk.skill_name.toLowerCase().includes(searchTerm.trim().toLowerCase()) &&
        !sk.category.toLowerCase().includes(searchTerm.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [genome, categoryFilter, statusFilter, onlyHidden, searchTerm]);

  const activeSources = useMemo(() => {
    if (!genome?.source_distribution) return [];
    return genome.source_distribution.filter((s) => s.evidence_count > 0 || s.source_type !== "self_declared");
  }, [genome]);

  const categoriesWithOrWithoutData = useMemo(() => {
    if (!genome?.categories) return [];
    return genome.categories;
  }, [genome]);

  return (
    <DashboardLayout
      title="Dynamic Personal Skill Genome"
      subtitle="Interactive multi-source competency map with evidence provenance and verification status"
    >
      {/* Methodology + Action Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-indigo-300" />
          <p className="text-xs leading-relaxed text-indigo-100">
            {genome?.methodology_note ||
              "Your Personal Skill Genome fuses self-declared skills, projects, GitHub activity, resume NLP, and technical assessments."}
          </p>
        </div>
        <button
          onClick={handleRecalculate}
          disabled={recalculating}
          className="accent-gradient inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 hover:opacity-95 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${recalculating ? "animate-spin" : ""}`} />
          {recalculating ? "Recalculating Genome..." : "Sync & Recalculate Genome"}
        </button>
      </div>

      {error && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="glass-card h-28 animate-pulse rounded-2xl p-5" />
          ))}
        </div>
      )}

      {!loading && genome && (
        <div className="mt-6 space-y-6">
          {/* KPI Row */}
          <div className="grid grid-cols-2 gap-3.5 sm:gap-4 xl:grid-cols-4">
            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Overall Genome Score</p>
                <Cpu className="h-4 w-4 text-indigo-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-white">
                {genome.overall_genome_score.toFixed(1)}%
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Avg confidence: {genome.average_confidence.toFixed(1)}%
              </p>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Assessment Verified</p>
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-emerald-300">
                {genome.verified_count} / {genome.total_skills}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                {genome.partially_verified_count} partially verified
              </p>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Inferred & Hidden</p>
                <Sparkles className="h-4 w-4 text-violet-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-violet-300">
                {genome.hidden_skills_count}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                {genome.inferred_count} inferred · {genome.self_reported_count} self-reported
              </p>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Evidence Signals</p>
                <Database className="h-4 w-4 text-sky-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-white">{genome.total_evidence_points}</p>
              <p className="mt-1 text-[11px] text-slate-400">
                Placement Readiness: {genome.placement_readiness_score.toFixed(1)}%
              </p>
            </div>
          </div>

          {/* Interactive Charts Row */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="glass-card rounded-2xl p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    10-Domain Skill Genome Radar
                  </h2>
                  <p className="text-xs text-slate-400">
                    Overall Genome Score vs Assessment-Verified Score per domain
                  </p>
                </div>
                <Layers className="h-4 w-4 text-indigo-400" />
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={categoriesWithOrWithoutData}>
                    <PolarGrid stroke="#1e293b" />
                    <PolarAngleAxis dataKey="short_label" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <PolarRadiusAxis
                      angle={30}
                      domain={[0, 100]}
                      tick={{ fill: "#64748b", fontSize: 10 }}
                    />
                    <Radar
                      name="Genome Score"
                      dataKey="average_score"
                      stroke="#818cf8"
                      fill="#6366f1"
                      fillOpacity={0.32}
                    />
                    <Radar
                      name="Verified Only"
                      dataKey="verified_score"
                      stroke="#34d399"
                      fill="#10b981"
                      fillOpacity={0.22}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        borderColor: "#334155",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card rounded-2xl p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Multi-Source Evidence Distribution
                  </h2>
                  <p className="text-xs text-slate-400">
                    Where your Skill Genome evidence originates and average source confidence
                  </p>
                </div>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activeSources} margin={{ bottom: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: "#94a3b8", fontSize: 10 }}
                      interval={0}
                      angle={-15}
                      textAnchor="end"
                    />
                    <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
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
                      dataKey="unique_skills"
                      name="Unique Skills"
                      fill="#6366f1"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="avg_confidence"
                      name="Avg Confidence %"
                      fill="#0ea5e9"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Skill Growth Tracker (from ProgressTracking snapshots) */}
          {genome.progress_history?.length > 0 && (
            <div className="glass-card rounded-2xl p-5 sm:p-6">
              <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Skill Growth &amp; Progress Tracker
                  </h2>
                  <p className="text-xs text-slate-400">
                    Longitudinal Skill Genome score, verified skill count, and roadmap progress
                  </p>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {genome.progress_history.length} snapshot(s) recorded
                </span>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={genome.progress_history} margin={{ left: 0, right: 12 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="snapshot_date" tick={{ fill: "#94a3b8", fontSize: 11 }} />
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
                    <Area
                      type="monotone"
                      dataKey="overall_genome_score"
                      name="Genome Score %"
                      stroke="#818cf8"
                      fill="#6366f1"
                      fillOpacity={0.28}
                    />
                    <Area
                      type="monotone"
                      dataKey="roadmap_progress_pct"
                      name="Roadmap Progress %"
                      stroke="#34d399"
                      fill="#10b981"
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Empty State if no skills */}
          {genome.skills.length === 0 ? (
            <div className="glass-card rounded-2xl p-10 text-center">
              <Cpu className="mx-auto h-10 w-10 text-slate-500" />
              <h3 className="mt-3 text-base font-semibold text-white">
                Your Skill Genome is ready to be populated
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
                Add projects, upload a resume, connect your GitHub profile, or complete a skill
                assessment to build your evidence-backed Skill Genome.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Link
                  to="/student/resume"
                  className="accent-gradient rounded-xl px-4 py-2 text-xs font-semibold text-white"
                >
                  Analyze Resume
                </Link>
                <Link
                  to="/student/github"
                  className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                >
                  Connect GitHub
                </Link>
              </div>
            </div>
          ) : (
            /* Interactive Skill Explorer + Evidence Provenance Inspector */
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Left 2 Columns: Filterable Skill Matrix */}
              <div className="glass-card rounded-2xl p-6 lg:col-span-2">
                <div className="flex flex-col justify-between gap-3 border-b border-slate-800 pb-4 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Skill Genome Explorer ({filteredSkills.length})
                    </h2>
                    <p className="text-xs text-slate-400">
                      Click any skill node to inspect its evidence provenance and verification path
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to="/student/skill-gaps"
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-[11px] font-semibold text-indigo-300 hover:bg-indigo-500/20"
                    >
                      Analyze Skill Gaps <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>

                {/* Filters */}
                <div className="mt-4 grid gap-3 sm:grid-cols-4">
                  <div className="relative sm:col-span-2">
                    <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-500" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search skill or domain..."
                      className="w-full rounded-xl border border-slate-700 bg-slate-900/70 py-2 pr-3 pl-8 text-xs text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="ALL">All Domains</option>
                    {genome.categories
                      .filter((c) => c.skill_count > 0)
                      .map((c) => (
                        <option key={c.category} value={c.category}>
                          {c.category} ({c.skill_count})
                        </option>
                      ))}
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="verified">Verified</option>
                    <option value="partially_verified">Partially Verified</option>
                    <option value="inferred">Inferred</option>
                    <option value="self_reported">Self-Reported</option>
                  </select>
                </div>

                <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={onlyHidden}
                    onChange={(e) => setOnlyHidden(e.target.checked)}
                    className="accent-violet-500"
                  />
                  Show only hidden skills discovered from portfolio evidence
                </label>

                {/* Skill Nodes Grid */}
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {filteredSkills.map((sk) => {
                    const isSelected = selectedSkill?.student_skill_id === sk.student_skill_id;
                    return (
                      <button
                        type="button"
                        key={sk.student_skill_id}
                        onClick={() => {
                          setSelectedSkill(sk);
                          if (window.innerWidth < 1024) {
                            document
                              .getElementById("evidence-inspector")
                              ?.scrollIntoView({ behavior: "smooth", block: "start" });
                          }
                        }}
                        className={`rounded-xl border p-4 text-left transition ${
                          isSelected
                            ? "border-indigo-500 bg-indigo-500/15 ring-1 ring-indigo-500/30"
                            : "border-slate-800 bg-slate-900/50 hover:border-slate-700"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold text-white">
                                {sk.skill_name}
                              </span>
                              {sk.is_hidden_skill && (
                                <span className="rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-violet-200">
                                  Hidden
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-400">{sk.category}</p>
                          </div>

                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold capitalize ${
                              STATUS_BADGE[sk.validation_status] || STATUS_BADGE.self_reported
                            }`}
                          >
                            {sk.validation_status.replace("_", " ")}
                          </span>
                        </div>

                        <div className="mt-3">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-400">
                              Genome Score:{" "}
                              <strong className="text-white">{sk.genome_score.toFixed(0)}%</strong>
                            </span>
                            <span className="text-slate-400">
                              Conf: <strong className="text-sky-300">{sk.confidence_score.toFixed(0)}%</strong>
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                              style={{ width: `${Math.min(100, sk.genome_score)}%` }}
                            />
                          </div>
                        </div>

                        <div className="mt-2.5 flex flex-wrap gap-1">
                          {sk.evidence_sources.map((src) => (
                            <span
                              key={src}
                              className="rounded border border-slate-700/80 bg-slate-950/60 px-1.5 py-0.5 text-[10px] uppercase text-slate-400"
                            >
                              {src.replace("_", " ")}
                            </span>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Provenance Inspector */}
              <div id="evidence-inspector" className="glass-card scroll-mt-20 rounded-2xl p-5 sm:p-6">
                <h2 className="text-sm font-semibold text-white">Evidence Provenance Inspector</h2>
                {selectedSkill ? (
                  <div className="mt-4 space-y-4">
                    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-bold text-white">
                          {selectedSkill.skill_name}
                        </h3>
                        {selectedSkill.validation_status === "verified" && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">{selectedSkill.category}</p>

                      <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                        <div className="rounded-lg bg-slate-950/60 p-2.5">
                          <p className="text-[10px] text-slate-400">Self-Reported</p>
                          <p className="mt-0.5 font-semibold capitalize text-slate-200">
                            {selectedSkill.self_reported_level}
                          </p>
                        </div>
                        <div className="rounded-lg bg-slate-950/60 p-2.5">
                          <p className="text-[10px] text-slate-400">Validated Level</p>
                          <p className="mt-0.5 font-semibold capitalize text-indigo-300">
                            {selectedSkill.validated_level}
                          </p>
                        </div>
                        <div className="rounded-lg bg-slate-950/60 p-2.5">
                          <p className="text-[10px] text-slate-400">Genome Score</p>
                          <p className="mt-0.5 font-semibold text-white">
                            {selectedSkill.genome_score.toFixed(1)}%
                          </p>
                        </div>
                        <div className="rounded-lg bg-slate-950/60 p-2.5">
                          <p className="text-[10px] text-slate-400">Industry Relevance</p>
                          <p className="mt-0.5 font-semibold text-emerald-300">
                            {selectedSkill.industry_relevance_score.toFixed(0)} / 100
                          </p>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-xs font-semibold uppercase text-slate-400">
                        Supporting Evidence ({selectedSkill.evidence_items.length})
                      </h4>
                      <div className="mt-2.5 space-y-2.5">
                        {selectedSkill.evidence_items.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            No granular evidence records attached yet.
                          </p>
                        ) : (
                          selectedSkill.evidence_items.map((ev) => (
                            <div
                              key={ev.id}
                              className="rounded-xl border border-slate-800 bg-slate-900/40 p-3 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo-300">
                                  {ev.source_type.replace("_", " ")}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  {ev.confidence.toFixed(0)}% conf
                                </span>
                              </div>
                              <p className="mt-2 leading-relaxed text-slate-300">
                                {ev.evidence_detail}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {selectedSkill.validation_status !== "verified" && (
                      <Link
                        to="/student/assessments"
                        className="accent-gradient flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white"
                      >
                        Validate via Assessment
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                ) : (
                  <p className="mt-4 text-xs text-slate-400">
                    Select a skill node on the left to view detailed evidence.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
