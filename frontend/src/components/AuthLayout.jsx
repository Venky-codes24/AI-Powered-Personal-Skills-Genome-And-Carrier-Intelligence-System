import { CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import BrandLogo from "./BrandLogo";

const HIGHLIGHTS = [
  {
    icon: Sparkles,
    title: "Multi-Source Evidence Fusion",
    desc: "Projects, resumes, GitHub activity, and assessments combine into one transparent Skill Genome.",
  },
  {
    icon: CheckCircle2,
    title: "Explainable Career Alignment",
    desc: "See exact skill gaps, confidence levels, and learning milestones behind every role match.",
  },
  {
    icon: ShieldCheck,
    title: "Role-Isolated Workspace Security",
    desc: "Protected by bcrypt hashing, JWT sessions, and single-use password recovery.",
  },
];

export default function AuthLayout({ children, maxWidth = "max-w-md" }) {
  return (
    <div className="bg-genome-grid relative min-h-screen bg-[#050811] text-slate-100 lg:grid lg:grid-cols-12">
      {/* Left Showcase Panel (Desktop) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-slate-800/80 bg-[#070B16]/90 p-10 lg:col-span-5 lg:flex xl:p-12">
        <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-indigo-600/15 blur-3xl" />
        <div className="pointer-events-none absolute right-0 bottom-0 h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl" />

        <div className="relative z-10">
          <BrandLogo to="/" />

          <div className="mt-12">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 font-mono text-[11px] font-medium text-indigo-300">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
              EXPLAINABLE GENOME ENGINE
            </span>
            <h2 className="font-display mt-4 text-3xl font-bold leading-tight text-white">
              Turn real technical proof into{" "}
              <span className="text-gradient-genome">verifiable career clarity</span>.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Built for students, placement cells, and academic administrators to measure
              placement readiness without black-box scores.
            </p>
          </div>

          <div className="mt-10 space-y-4">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-slate-800/80 bg-slate-900/45 p-4"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-indigo-500/25 bg-indigo-500/10 text-indigo-300">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white">{item.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-slate-800/80 pt-6 text-[11px] text-slate-500">
          <span>SkillGenome AI Platform</span>
          <span className="font-mono text-slate-400">10-Domain Matrix · v1.0</span>
        </div>
      </aside>

      {/* Right Form Panel */}
      <main className="flex min-h-screen flex-col justify-center px-4 py-10 sm:px-6 lg:col-span-7 lg:px-12">
        <div className={`mx-auto w-full ${maxWidth}`}>
          <div className="mb-8 flex justify-center lg:hidden">
            <BrandLogo to="/" />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
