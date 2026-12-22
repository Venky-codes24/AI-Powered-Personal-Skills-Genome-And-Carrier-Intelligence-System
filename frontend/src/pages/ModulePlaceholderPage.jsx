import { Link } from "react-router-dom";
import { ArrowLeft, Layers } from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";

export default function ModulePlaceholderPage({ title, phase, description }) {
  return (
    <DashboardLayout title={title} subtitle={`Scheduled for ${phase}`}>
      <div className="glass-card mx-auto max-w-2xl rounded-2xl p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-500/30">
          <Layers className="h-6 w-6" />
        </div>
        <span className="mt-4 inline-block rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-300">
          {phase} Module
        </span>
        <h2 className="mt-3 text-xl font-bold text-white">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">{description}</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/student/dashboard"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Overview
          </Link>
          <Link
            to="/student/profile"
            className="accent-gradient rounded-xl px-4 py-2 text-xs font-semibold text-white"
          >
            Enrich Profile Data
          </Link>
        </div>
      </div>
    </DashboardLayout>
  );
}
