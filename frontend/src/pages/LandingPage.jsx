import { Link } from "react-router-dom";
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Compass,
  Cpu,
  FileSearch,
  GitBranch,
  LineChart,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { roleHomePath } from "../components/ProtectedRoute";
import BrandLogo from "../components/BrandLogo";

const FEATURES = [
  {
    icon: Cpu,
    accent: "text-indigo-300 bg-indigo-500/15 ring-indigo-500/25",
    title: "Dynamic Personal Skill Genome",
    desc: "Map capabilities across 10 engineering domains with confidence levels, evidence sources, and validation status.",
  },
  {
    icon: FileSearch,
    accent: "text-cyan-300 bg-cyan-500/15 ring-cyan-500/25",
    title: "AI Resume & Estimated ATS Scoring",
    desc: "NLP extraction for PDF and DOCX resumes with transparent keyword gap feedback and improvement suggestions.",
  },
  {
    icon: GitBranch,
    accent: "text-emerald-300 bg-emerald-500/15 ring-emerald-500/25",
    title: "GitHub Activity & Complexity Signals",
    desc: "Multi-indicator repository analysis covering languages, documentation, tests, and consistency—not raw commit counts.",
  },
  {
    icon: Sparkles,
    accent: "text-violet-300 bg-violet-500/15 ring-violet-500/25",
    title: "Hidden Skill Discovery Engine",
    desc: "Uncover implicit competencies from projects, repositories, and coursework while distinguishing inferred vs verified skills.",
  },
  {
    icon: Compass,
    accent: "text-amber-300 bg-amber-500/15 ring-amber-500/25",
    title: "Explainable Roadmaps & Interview Prep",
    desc: "Weekly learning milestones, curated study resources, and AI-evaluated mock technical & behavioral interviews.",
  },
  {
    icon: Users,
    accent: "text-sky-300 bg-sky-500/15 ring-sky-500/25",
    title: "Role-Based Placement Intelligence",
    desc: "Dedicated workspaces for Students, Placement Officers, and Administrators with strict data isolation.",
  },
];

const PIPELINE_STEPS = [
  {
    step: "01",
    title: "Ingest Real Signals",
    desc: "Upload PDF/DOCX resumes, sync GitHub repositories, and log academic projects or certifications.",
  },
  {
    step: "02",
    title: "Verify Your Skill Genome",
    desc: "Hidden skills are inferred conservatively and promoted to verified status through technical assessments.",
  },
  {
    step: "03",
    title: "Close Gaps & Ace Interviews",
    desc: "Follow a role-targeted learning roadmap and practice AI-graded mock interviews before placement drives.",
  },
];

const PREVIEW_SKILLS = [
  { name: "Python", status: "Verified", score: 92, color: "bg-emerald-400" },
  { name: "Machine Learning", status: "Partially Verified", score: 78, color: "bg-indigo-400" },
  { name: "FastAPI & REST", status: "Inferred (GitHub)", score: 74, color: "bg-cyan-400" },
  { name: "SQL & Schemas", status: "Verified", score: 84, color: "bg-emerald-400" },
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="bg-genome-grid min-h-screen overflow-x-hidden bg-[#060911] text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#060911]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <BrandLogo to="/" />

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {user ? (
              <Link
                to={roleHomePath(user.role)}
                className="accent-gradient inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:opacity-95 sm:px-4 sm:text-sm"
              >
                Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800/70 hover:text-white sm:px-4 sm:text-sm"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="accent-gradient inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:opacity-95 sm:px-4 sm:text-sm"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-800/70">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          {/* Left Hero Copy */}
          <div className="lg:col-span-7">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1.5 text-xs font-medium text-indigo-300">
              <BrainCircuit className="h-3.5 w-3.5 text-cyan-300" />
              Explainable AI/ML Career & Placement Intelligence Platform
            </div>

            <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
              Map Your{" "}
              <span className="text-gradient-genome">Personal Skill Genome</span>{" "}
              With Evidence, Not Guesswork
            </h1>

            <p className="mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Fuse resumes, GitHub repositories, academic records, and technical assessments into
              one unified intelligence system. Discover hidden competencies, close skill gaps, and
              prepare for technical interviews with transparent AI feedback.
            </p>

            <div className="mt-9 flex flex-col items-center gap-4 sm:flex-row">
              <Link
                to="/register"
                className="accent-gradient inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-indigo-600/25 transition hover:opacity-95 sm:w-auto"
              >
                Create Student Genome
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 px-6 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-indigo-500/40 hover:bg-slate-800 sm:w-auto"
              >
                Sign In to Workspace
              </Link>
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-3 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Evidence-Backed Skill Scoring
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-indigo-400" />
                JWT & Role-Based Access Control
              </span>
              <span className="flex items-center gap-1.5">
                <LineChart className="h-4 w-4 text-cyan-400" />
                Transparent Placement Analytics
              </span>
            </div>
          </div>

          {/* Right Live Genome Blueprint Card */}
          <div className="lg:col-span-5">
            <div className="glass-card relative overflow-hidden rounded-3xl p-6">
              <div className="pointer-events-none absolute -top-16 -right-16 h-44 w-44 rounded-full bg-indigo-500/20 blur-3xl" />

              <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
                <div>
                  <p className="font-mono text-[10px] font-semibold tracking-wider text-cyan-300 uppercase">
                    Live Genome Blueprint
                  </p>
                  <p className="font-display mt-0.5 text-sm font-semibold text-white">
                    AI/ML & Backend Track
                  </p>
                </div>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-300">
                  84.5% Ready
                </span>
              </div>

              {/* Stylized SVG Radar Motif + Summary */}
              <div className="mt-5 flex items-center gap-5">
                <div className="relative flex h-28 w-28 shrink-0 items-center justify-center rounded-2xl border border-slate-800 bg-slate-950/60">
                  <svg viewBox="0 0 100 100" className="h-24 w-24">
                    <polygon
                      points="50,8 88,30 88,70 50,92 12,70 12,30"
                      fill="none"
                      stroke="rgba(148,163,184,0.18)"
                      strokeWidth="1"
                    />
                    <polygon
                      points="50,22 76,37 76,63 50,78 24,63 24,37"
                      fill="none"
                      stroke="rgba(148,163,184,0.14)"
                      strokeWidth="1"
                    />
                    <polygon
                      points="50,12 84,33 78,68 50,85 20,64 19,35"
                      fill="rgba(99,102,241,0.28)"
                      stroke="#818cf8"
                      strokeWidth="1.8"
                    />
                    <polygon
                      points="50,20 75,38 72,62 50,76 28,60 27,40"
                      fill="rgba(34,211,238,0.16)"
                      stroke="#22d3ee"
                      strokeWidth="1.4"
                    />
                  </svg>
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="rounded-xl border border-slate-800/80 bg-slate-900/60 px-3 py-2">
                    <p className="text-[10px] text-slate-400">Top Career Alignment</p>
                    <p className="text-xs font-semibold text-white">AI/ML Engineer · 86% Match</p>
                  </div>
                  <div className="rounded-xl border border-slate-800/80 bg-slate-900/60 px-3 py-2">
                    <p className="text-[10px] text-slate-400">Evidence Signals Fused</p>
                    <p className="font-mono text-xs font-semibold text-indigo-300">
                      Resume + GitHub + 2 Assessments
                    </p>
                  </div>
                </div>
              </div>

              {/* Skill Provenance Bars */}
              <div className="mt-5 space-y-3">
                {PREVIEW_SKILLS.map((sk) => (
                  <div key={sk.name}>
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-white">{sk.name}</span>
                        <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] text-slate-300">
                          {sk.status}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-slate-200">
                        {sk.score}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full ${sk.color}`}
                        style={{ width: `${sk.score}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step Workflow Strip */}
      <section className="border-b border-slate-800/70 bg-[#070B16]/70">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-3">
            {PIPELINE_STEPS.map((item) => (
              <div
                key={item.step}
                className="flex items-start gap-4 rounded-2xl border border-slate-800/80 bg-slate-900/40 p-5"
              >
                <span className="font-mono rounded-xl border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1 text-xs font-bold text-indigo-300">
                  {item.step}
                </span>
                <div>
                  <h3 className="font-display text-sm font-semibold text-white">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mb-12 max-w-2xl">
          <p className="font-mono text-xs font-semibold tracking-wider text-cyan-300 uppercase">
            Platform Architecture
          </p>
          <h2 className="font-display mt-2 text-2xl font-bold text-white sm:text-3xl">
            Built for transparent, multi-source career intelligence
          </h2>
          <p className="mt-3 text-sm text-slate-400">
            Every recommendation links back to verifiable student evidence—projects, validated
            assessments, repositories, and industry requirement datasets.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="glass-card glass-card-hover rounded-2xl p-6">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ring-1 ${item.accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-display mt-4 text-base font-semibold text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p>AI-Powered Personal Skill Genome & Career Intelligence System</p>
          <p className="font-mono text-[11px]">React + FastAPI + Explainable AI/ML</p>
        </div>
      </footer>
    </div>
  );
}
