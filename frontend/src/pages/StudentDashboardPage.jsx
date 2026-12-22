import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  Compass,
  Cpu,
  FileText,
  FolderGit2,
  MessageSquareCode,
  Sparkles,
  Target,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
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
import { fetchStudentDashboard } from "../api/student";

function RadialGauge({ value, label, strokeColor, textColor }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3.5">
      <div className="relative flex h-20 w-20 items-center justify-center">
        <svg className="h-20 w-20 -rotate-90" viewBox="0 0 84 84">
          <circle
            cx="42"
            cy="42"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="6"
          />
          <circle
            cx="42"
            cy="42"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <span className={`font-display absolute text-sm font-bold tabular-nums ${textColor}`}>
          {clamped.toFixed(0)}%
        </span>
      </div>
      <span className="mt-1.5 text-[11px] font-medium text-slate-300">{label}</span>
    </div>
  );
}

export default function StudentDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    async function loadDashboard() {
      try {
        const res = await fetchStudentDashboard();
        if (mounted) setData(res);
      } catch (err) {
        if (mounted) {
          setError(err.response?.data?.detail || "Failed to load student dashboard.");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <DashboardLayout title="Student Dashboard" subtitle="Loading your Skill Genome analytics...">
        <div className="glass-card mb-6 h-44 animate-pulse rounded-3xl p-6" />
        <div className="grid grid-cols-2 gap-3.5 sm:gap-4 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="glass-card h-28 animate-pulse rounded-2xl p-5" />
          ))}
        </div>
      </DashboardLayout>
    );
  }

  if (error) {
    return (
      <DashboardLayout title="Student Dashboard">
        <div className="flex items-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-200">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      </DashboardLayout>
    );
  }

  const statCards = [
    {
      label: "Skill Genome Score",
      value: `${data.overall_genome_score.toFixed(1)}%`,
      sub: `${data.total_identified_skills} tracked skills`,
      icon: Cpu,
      accent: "text-indigo-300 bg-indigo-500/15 ring-1 ring-indigo-500/25",
    },
    {
      label: "Placement Readiness",
      value: `${data.placement_readiness_score.toFixed(1)}%`,
      sub:
        data.resume_ats_score !== null
          ? `Est. ATS Score: ${data.resume_ats_score.toFixed(1)}/100`
          : "Upload resume for ATS estimate",
      icon: Target,
      accent: "text-sky-300 bg-sky-500/15 ring-1 ring-sky-500/25",
    },
    {
      label: "Validated Skills",
      value: `${data.validated_skills_count} / ${data.total_identified_skills}`,
      sub: `${data.hidden_skills_count} hidden skills discovered`,
      icon: CheckCircle2,
      accent: "text-emerald-300 bg-emerald-500/15 ring-1 ring-emerald-500/25",
    },
    {
      label: "Portfolio Evidence",
      value: `${data.projects_count + data.internships_count + data.certifications_count}`,
      sub: `${data.projects_count} projects · ${data.internships_count} internships`,
      icon: FolderGit2,
      accent: "text-violet-300 bg-violet-500/15 ring-1 ring-violet-500/25",
    },
  ];

  const quickActions = [
    { label: "Skill Genome", to: "/student/genome", icon: Cpu },
    { label: "Analyze Resume", to: "/student/resume", icon: FileText },
    { label: "Roadmap", to: "/student/roadmap", icon: Compass },
    { label: "AI Interview", to: "/student/interview", icon: MessageSquareCode },
  ];

  return (
    <DashboardLayout
      title={`Welcome back, ${data.student_name}`}
      subtitle={
        data.headline ||
        `${data.department || "Department not set"} · Class of ${data.graduation_year || "TBD"}`
      }
    >
      {/* Executive Career Intelligence Banner */}
      <div className="glass-card relative mb-6 overflow-hidden rounded-3xl p-5 sm:p-7">
        <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-3 py-1 font-mono text-[10px] font-semibold tracking-wider text-indigo-300 uppercase">
              <Sparkles className="h-3 w-3 text-sky-300" />
              Personal Career Intelligence Summary
            </div>
            <h2 className="font-display mt-3 text-xl font-bold text-white sm:text-2xl">
              {data.headline || "Your Evidence-Backed Skill Profile"}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
              {data.profile_completion_percentage < 100
                ? `Profile completion is at ${data.profile_completion_percentage}%. Add projects, resume evidence, and validated assessments to raise placement readiness.`
                : "Your profile is 100% complete. Keep validating skills and practicing AI mock interviews for target roles."}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {quickActions.map((act) => {
                const Icon = act.icon;
                return (
                  <Link
                    key={act.to}
                    to={act.to}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-indigo-400/40 hover:bg-indigo-500/15 hover:text-white"
                  >
                    <Icon className="h-3.5 w-3.5 text-sky-300" />
                    {act.label}
                  </Link>
                );
              })}
              {data.profile_completion_percentage < 100 && (
                <Link
                  to="/student/profile"
                  className="accent-gradient inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-indigo-600/25"
                >
                  Complete Profile
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 self-start sm:self-auto">
            <RadialGauge
              value={data.overall_genome_score}
              label="Genome Score"
              strokeColor="#818cf8"
              textColor="text-indigo-200"
            />
            <RadialGauge
              value={data.placement_readiness_score}
              label="Readiness"
              strokeColor="#38bdf8"
              textColor="text-sky-200"
            />
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3.5 sm:gap-4 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="glass-card glass-card-hover rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-slate-400 sm:text-xs">{card.label}</p>
                <div className={`rounded-xl p-2 ${card.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="font-display mt-3 text-xl font-bold tabular-nums text-white sm:text-2xl">
                {card.value}
              </p>
              <p className="mt-1 text-[11px] text-slate-400 sm:text-xs">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Skill Genome Category Map</h2>
              <p className="text-xs text-slate-400">
                Aggregated proficiency across core engineering categories
              </p>
            </div>
            <Sparkles className="h-4 w-4 text-sky-400" />
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={data.category_breakdown}>
                <PolarGrid stroke="rgba(255,255,255,0.08)" />
                <PolarAngleAxis dataKey="short_label" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 100]}
                  tick={{ fill: "#64748b", fontSize: 10 }}
                />
                <Radar
                  name="Score"
                  dataKey="score"
                  stroke="#818cf8"
                  fill="#6366f1"
                  fillOpacity={0.32}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0b101b",
                    borderColor: "rgba(255,255,255,0.12)",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Placement Readiness Dimensions</h2>
              <p className="text-xs text-slate-400">
                Transparent breakdown of current readiness signals
              </p>
            </div>
            <Briefcase className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.readiness_breakdown}
                layout="vertical"
                margin={{ left: 4, right: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis type="number" domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="dimension"
                  width={106}
                  tick={{ fill: "#cbd5e1", fontSize: 10 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0b101b",
                    borderColor: "rgba(255,255,255,0.12)",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="score" fill="#6366f1" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Grid: Next Steps & Recent Activity */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-white">Recommended Next Actions</h2>
          <div className="mt-4 space-y-2.5">
            {data.next_steps.map((step, idx) => (
              <Link
                key={step.title}
                to={step.action_path}
                className="group flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 transition hover:border-indigo-500/40 hover:bg-indigo-500/[0.06]"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="font-mono mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-[11px] font-semibold text-indigo-300">
                    0{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white">{step.title}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{step.detail}</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-indigo-300" />
              </Link>
            ))}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Recent Profile Activity</h2>
            <Award className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-4 space-y-2.5">
            {data.recent_activities.map((item, idx) => (
              <div
                key={`${item.title}-${idx}`}
                className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5"
              >
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.7)]" />
                <div className="min-w-0">
                  <p className="text-sm text-slate-200">{item.title}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                    {new Date(item.timestamp).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
