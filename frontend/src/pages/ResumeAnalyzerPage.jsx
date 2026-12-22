import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Info,
  Sparkles,
  UploadCloud,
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
import { downloadResumeReport, fetchLatestResume, uploadResume } from "../api/analysis";

const TARGET_ROLES = [
  "",
  "AI/ML Engineer",
  "Python Developer",
  "Data Analyst",
  "Data Scientist",
  "Full Stack Developer",
];

export default function ResumeAnalyzerPage() {
  const [analysis, setAnalysis] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [targetRole, setTargetRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchLatestResume()
      .then((res) => setAnalysis(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setError("Please select a PDF or DOCX resume file.");
      return;
    }
    setError("");
    setUploading(true);
    try {
      const res = await uploadResume(selectedFile, targetRole);
      setAnalysis(res);
      setSelectedFile(null);
    } catch (err) {
      setError(extractApiError(err, "Resume upload and analysis failed."));
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadReport = async () => {
    if (!analysis) return;
    try {
      const blob = await downloadResumeReport(analysis.resume_id);
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `resume_report_${analysis.resume_id}.md`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractApiError(err, "Could not download report."));
    }
  };

  const scoreChartData = analysis
    ? [
        { metric: "Skill Relevance", score: analysis.skill_relevance_score },
        { metric: "Role Keywords", score: analysis.keyword_score },
        { metric: "Project Quality", score: analysis.project_quality_score },
        { metric: "Structure", score: analysis.structure_score },
        { metric: "Education", score: analysis.education_score },
        { metric: "Readability", score: analysis.formatting_readability_score },
      ]
    : [];

  return (
    <DashboardLayout
      title="AI Resume Analyzer & Estimated ATS Scoring"
      subtitle="NLP entity extraction, TF-IDF role compatibility, and actionable resume feedback"
    >
      {/* Upload Card */}
      <form onSubmit={handleUpload} className="glass-card rounded-2xl p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="flex-1">
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Upload Resume (PDF or DOCX, max 5 MB)
            </label>
            <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-700 bg-slate-900/60 px-4 py-3">
              <UploadCloud className="h-5 w-5 shrink-0 text-indigo-400" />
              <input
                type="file"
                accept=".pdf,.docx"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-500/20 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-300 hover:file:bg-indigo-500/30"
              />
            </div>
          </div>

          <div className="w-full lg:w-64">
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Target Role (optional)
            </label>
            <select
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Auto-detect best role</option>
              {TARGET_ROLES.filter(Boolean).map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={uploading}
            className="accent-gradient min-h-[42px] w-full shrink-0 rounded-xl px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:opacity-95 disabled:opacity-60 lg:w-auto"
          >
            {uploading ? "Analyzing Resume..." : "Analyze Resume"}
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {loading && <div className="glass-card mt-6 h-52 animate-pulse rounded-2xl p-6" />}

      {!loading && !analysis && (
        <div className="glass-card mt-6 rounded-2xl p-10 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-500" />
          <p className="mt-3 text-sm font-semibold text-white">No resume analyzed yet</p>
          <p className="mt-1 text-xs text-slate-400">
            Upload your PDF or DOCX resume above to extract skills and calculate your estimated ATS
            compatibility score.
          </p>
        </div>
      )}

      {analysis && (
        <div className="mt-6 space-y-6">
          {/* Disclaimer Banner */}
          <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-100">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>{analysis.scoring_disclaimer}</span>
          </div>

          {/* Top Summary & Chart */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="glass-card flex flex-col justify-between rounded-2xl p-6">
              <div>
                <p className="text-xs font-medium text-slate-400">Estimated ATS-Style Score</p>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-4xl font-bold text-white">
                    {analysis.estimated_ats_score.toFixed(1)}
                  </span>
                  <span className="text-sm text-slate-400">/ 100</span>
                </div>
                <p className="mt-2 text-xs text-indigo-300">
                  Evaluated for: <span className="font-semibold">{analysis.target_role}</span>
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  File: {analysis.file_name} · {analysis.extracted_info?.word_count || 0} words
                </p>
              </div>

              <button
                type="button"
                onClick={handleDownloadReport}
                className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                Download Improvement Report
              </button>
            </div>

            <div className="glass-card rounded-2xl p-6 lg:col-span-2">
              <h2 className="text-sm font-semibold text-white">Scoring Dimension Breakdown</h2>
              <div className="mt-4 h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scoreChartData} margin={{ bottom: 24 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="metric"
                      interval={0}
                      angle={-22}
                      textAnchor="end"
                      tick={{ fill: "#94a3b8", fontSize: 10 }}
                    />
                    <YAxis domain={[0, 100]} width={32} tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        borderColor: "#334155",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="score" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Skills & Missing Keywords */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="glass-card rounded-2xl p-6">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <h3 className="text-sm font-semibold text-white">
                  Extracted Technical Skills ({analysis.extracted_skills.length})
                </h3>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {analysis.extracted_skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-200"
                  >
                    {skill}
                  </span>
                ))}
              </div>

              <h4 className="mt-6 text-xs font-semibold text-slate-300 uppercase">
                Missing Keywords for {analysis.target_role}
              </h4>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {analysis.missing_keywords.length === 0 ? (
                  <span className="text-xs text-slate-400">All core keywords detected!</span>
                ) : (
                  analysis.missing_keywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-200"
                    >
                      {kw}
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="glass-card rounded-2xl p-6">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-violet-400" />
                <h3 className="text-sm font-semibold text-white">
                  Improvement Suggestions & Suitable Roles
                </h3>
              </div>
              <ul className="mt-4 space-y-2 text-xs text-slate-300">
                {analysis.improvement_suggestions.map((tip, i) => (
                  <li
                    key={i}
                    className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 leading-relaxed"
                  >
                    {tip}
                  </li>
                ))}
              </ul>

              <h4 className="mt-5 text-xs font-semibold text-slate-300 uppercase">
                TF-IDF Suitable Job Roles
              </h4>
              <div className="mt-2.5 space-y-2">
                {analysis.suitable_roles.slice(0, 4).map((r) => (
                  <div
                    key={r.role}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/40 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-white">{r.role}</span>
                    <span className="font-semibold text-indigo-300">
                      {r.compatibility_score}% match
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
