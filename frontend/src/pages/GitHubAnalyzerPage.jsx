import { useEffect, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  ExternalLink,
  FlaskConical,
  GitBranch,
  Info,
  Star,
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
import { connectGitHub, fetchMyGitHub } from "../api/analysis";

export default function GitHubAnalyzerPage() {
  const [report, setReport] = useState(null);
  const [username, setUsername] = useState("");
  const [token, setToken] = useState("");
  const [showTokenInput, setShowTokenInput] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchMyGitHub()
      .then((res) => {
        if (res) {
          setReport(res);
          setUsername(res.github_username);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSync = async (e) => {
    e.preventDefault();
    const cleaned = username.trim();
    if (!cleaned) return;
    if (cleaned.includes("@") && !cleaned.startsWith("@")) {
      setError("Enter your GitHub username (e.g., Venky-codes24) or GitHub URL, not an email address.");
      return;
    }
    setError("");
    setSyncing(true);
    try {
      const data = await connectGitHub({
        github_username: cleaned,
        access_token: showTokenInput && token.trim() ? token.trim() : null,
      });
      setReport(data);
      setToken("");
    } catch (err) {
      setError(extractApiError(err, "Unable to analyze GitHub profile."));
    } finally {
      setSyncing(false);
    }
  };

  const langData = report
    ? Object.entries(report.primary_languages || {}).map(([name, share]) => ({
        language: name,
        percentage: share,
      }))
    : [];

  return (
    <DashboardLayout
      title="GitHub & Programming Behavior Analyzer"
      subtitle="Multi-indicator analysis of repositories, language diversity, tests, and documentation"
    >
      <form onSubmit={handleSync} autoComplete="off" className="glass-card rounded-2xl p-6">
        <div className="grid gap-4 lg:grid-cols-3 lg:items-end">
          <div className={showTokenInput ? "" : "lg:col-span-2"}>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              GitHub Username or Profile URL
            </label>
            <input
              type="text"
              name="github_handle"
              autoComplete="off"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g., Venky-codes24 or https://github.com/Venky-codes24"
              className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {showTokenInput && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Personal Access Token (Encrypted at rest)
              </label>
              <input
                type="password"
                name="github_pat_token"
                autoComplete="new-password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="ghp_... (optional)"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={syncing}
            className="accent-gradient rounded-xl px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 hover:opacity-95 disabled:opacity-60"
          >
            {syncing ? "Analyzing Repositories..." : "Sync & Analyze GitHub"}
          </button>
        </div>

        <div className="mt-3">
          <button
            type="button"
            onClick={() => {
              setShowTokenInput((prev) => !prev);
              setToken("");
            }}
            className="text-[11px] font-medium text-indigo-400 hover:text-indigo-300"
          >
            {showTokenInput
              ? "Hide Personal Access Token (public repos work without a token)"
              : "+ Optional: Add GitHub Personal Access Token (for higher API rate limits)"}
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

      {!loading && !report && (
        <div className="glass-card mt-6 rounded-2xl p-10 text-center">
          <GitBranch className="mx-auto h-10 w-10 text-slate-500" />
          <p className="mt-3 text-sm font-semibold text-white">No GitHub account connected</p>
          <p className="mt-1 text-xs text-slate-400">
            Enter your GitHub username above to analyze public repositories and feed skills into
            your Skill Genome.
          </p>
        </div>
      )}

      {report && (
        <div className="mt-6 space-y-6">
          <div className="flex items-start gap-3 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-4 text-xs text-indigo-100">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
            <span>{report.limitations_note}</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="glass-card rounded-2xl p-5">
              <p className="text-xs text-slate-400">Public Repositories</p>
              <p className="mt-2 text-2xl font-bold text-white">{report.public_repos_count}</p>
              <p className="mt-1 text-[11px] text-slate-400">
                {report.analysis_summary?.original_repos_analyzed || 0} original analyzed
              </p>
            </div>
            <div className="glass-card rounded-2xl p-5">
              <p className="text-xs text-slate-400">Total Stars</p>
              <p className="mt-2 text-2xl font-bold text-white">{report.total_stars}</p>
              <p className="mt-1 text-[11px] text-slate-400">
                {report.followers_count} followers
              </p>
            </div>
            <div className="glass-card rounded-2xl p-5">
              <p className="text-xs text-slate-400">Activity Consistency</p>
              <p className="mt-2 text-2xl font-bold text-indigo-300">
                {report.consistency_score}%
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                {report.analysis_summary?.active_months_observed || 0} active months observed
              </p>
            </div>
            <div className="glass-card rounded-2xl p-5">
              <p className="text-xs text-slate-400">Project Complexity Index</p>
              <p className="mt-2 text-2xl font-bold text-violet-300">
                {report.complexity_score}%
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Docs, tests & multi-language depth
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="glass-card rounded-2xl p-6">
              <h2 className="text-sm font-semibold text-white">Language Distribution (%)</h2>
              <div className="mt-4 h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={langData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="language" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        borderColor: "#334155",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="percentage" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card rounded-2xl p-6">
              <h2 className="text-sm font-semibold text-white">
                Skills Identified from Repositories ({report.identified_skills.length})
              </h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {report.identified_skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-lg border border-indigo-500/30 bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-200"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-6">
            <h2 className="text-sm font-semibold text-white">Analyzed Original Repositories</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {report.repositories.map((repo) => (
                <div
                  key={repo.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/50 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <a
                      href={repo.html_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-300 hover:underline"
                    >
                      {repo.repo_name}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                      {repo.complexity_indicator} complexity
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-400">
                    {repo.description || "No repository description provided."}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                    {repo.primary_language && (
                      <span className="text-slate-200">{repo.primary_language}</span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3 w-3 text-amber-400" /> {repo.stars_count}
                    </span>
                    {repo.has_readme && (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <BookOpen className="h-3 w-3" /> README
                      </span>
                    )}
                    {repo.has_tests && (
                      <span className="inline-flex items-center gap-1 text-sky-300">
                        <FlaskConical className="h-3 w-3" /> Tests
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
