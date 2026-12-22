import { Link } from "react-router-dom";

export default function BrandLogo({ to = "/", compact = false }) {
  return (
    <Link to={to} className="group inline-flex items-center gap-2.5">
      <div className="accent-gradient relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-lg shadow-indigo-600/25 ring-1 ring-white/15 transition group-hover:scale-[1.03]">
        {/* Custom Genome Helix / Neural Node SVG Mark */}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-5 w-5 text-white"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M7 4c0 4 10 4 10 8s-10 4-10 8" />
          <path d="M17 4c0 4-10 4-10 8s10 4 10 8" className="opacity-70" />
          <line x1="8.5" y1="6.5" x2="15.5" y2="6.5" />
          <line x1="8.5" y1="17.5" x2="15.5" y2="17.5" />
          <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
        </svg>
      </div>

      {!compact && (
        <div className="leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="font-display text-base font-bold tracking-tight text-white">
              SkillGenome
            </span>
            <span className="rounded-md border border-cyan-400/25 bg-cyan-400/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
              AI
            </span>
          </div>
          <p className="text-[10px] font-medium tracking-wide text-slate-400">
            Career Intelligence
          </p>
        </div>
      )}
    </Link>
  );
}
