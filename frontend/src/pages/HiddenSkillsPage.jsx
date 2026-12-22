import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Info, RefreshCw, Sparkles } from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import { extractApiError } from "../api/client";
import { discoverHiddenSkills, fetchDiscoveredSkills } from "../api/analysis";

const STATUS_STYLE = {
  verified: "border-emerald-500/30 bg-emerald-500/15 text-emerald-200",
  partially_verified: "border-sky-500/30 bg-sky-500/15 text-sky-200",
  inferred: "border-violet-500/30 bg-violet-500/15 text-violet-200",
  self_reported: "border-slate-700 bg-slate-800 text-slate-300",
};

export default function HiddenSkillsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchDiscoveredSkills()
      .then(setData)
      .catch((err) => setError(extractApiError(err, "Failed to load discovered skills.")))
      .finally(() => setLoading(false));
  }, []);

  const handleRunDiscovery = async () => {
    setError("");
    setRunning(true);
    try {
      const res = await discoverHiddenSkills();
      setData(res);
    } catch (err) {
      setError(extractApiError(err, "Hidden skill discovery failed."));
    } finally {
      setRunning(false);
    }
  };

  return (
    <DashboardLayout
      title="Hidden Skill Discovery Engine"
      subtitle="Implicit competencies inferred from projects, GitHub repositories, resumes, and coursework"
    >
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-violet-500/30 bg-violet-500/10 p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-violet-300" />
          <p className="text-xs leading-relaxed text-violet-100">
            {data?.methodology_note ||
              "Inferred skills are surfaced from evidence across your portfolio and remain unverified until validated through a technical assessment."}
          </p>
        </div>
        <button
          onClick={handleRunDiscovery}
          disabled={running}
          className="accent-gradient inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${running ? "animate-spin" : ""}`} />
          {running ? "Scanning Evidence..." : "Re-scan All Evidence"}
        </button>
      </div>

      {error && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      {loading && <div className="glass-card mt-6 h-52 animate-pulse rounded-2xl p-6" />}

      {data && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
            <div className="glass-card rounded-2xl p-5">
              <p className="text-xs text-slate-400">Total Identified Skills</p>
              <p className="mt-2 text-2xl font-bold text-white">{data.total_skills}</p>
            </div>
            <div className="glass-card rounded-2xl p-5">
              <p className="text-xs text-slate-400">Hidden Skills Discovered</p>
              <p className="mt-2 text-2xl font-bold text-violet-300">{data.hidden_skills_count}</p>
            </div>
            <div className="glass-card rounded-2xl p-5">
              <p className="text-xs text-slate-400">Assessment Verified</p>
              <p className="mt-2 text-2xl font-bold text-emerald-300">{data.verified_count}</p>
            </div>
            <div className="glass-card rounded-2xl p-5">
              <p className="text-xs text-slate-400">Inferred / Partially Verified</p>
              <p className="mt-2 text-2xl font-bold text-sky-300">{data.inferred_count}</p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {data.skills.map((sk) => (
              <div key={sk.student_skill_id} className="glass-card rounded-2xl p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-white">{sk.skill_name}</h3>
                      {sk.is_hidden_skill && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/20 px-2 py-0.5 text-[10px] font-semibold text-violet-200">
                          <Sparkles className="h-3 w-3" /> Hidden Skill
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">{sk.category}</p>
                  </div>

                  <span
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold capitalize ${
                      STATUS_STYLE[sk.validation_status] || STATUS_STYLE.self_reported
                    }`}
                  >
                    {sk.validation_status === "verified" && (
                      <CheckCircle2 className="mr-1 inline h-3 w-3" />
                    )}
                    {sk.validation_status.replace("_", " ")}
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-6 text-xs">
                  <div>
                    <span className="text-slate-400">Confidence: </span>
                    <span className="font-semibold text-white">{sk.confidence_score}%</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Genome Score: </span>
                    <span className="font-semibold text-indigo-300">{sk.genome_score}%</span>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {sk.evidence_sources.map((src) => (
                    <span
                      key={src}
                      className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] uppercase text-slate-300"
                    >
                      {src}
                    </span>
                  ))}
                </div>

                {sk.evidence_details.length > 0 && (
                  <ul className="mt-3 space-y-1 text-[11px] text-slate-400">
                    {sk.evidence_details.map((det, idx) => (
                      <li key={idx}>• {det}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
