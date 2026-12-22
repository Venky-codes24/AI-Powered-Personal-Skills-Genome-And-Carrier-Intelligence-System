import { useEffect, useState } from "react";
import { AlertCircle, Cpu, Database, ShieldCheck, Users } from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import { fetchAdminOverview } from "../api/student";

export default function AdminDashboardPage() {
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchAdminOverview()
      .then(setOverview)
      .catch((err) => setError(err.response?.data?.detail || "Failed to load admin overview."));
  }, []);

  return (
    <DashboardLayout
      title="Admin Control Console"
      subtitle="Platform governance, skill taxonomy, and system analytics"
    >
      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!overview && !error && (
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="glass-card h-28 animate-pulse rounded-2xl p-5" />
          ))}
        </div>
      )}

      {overview && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="glass-card glass-card-hover rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-400">Registered Students</p>
              <div className="rounded-xl bg-indigo-500/15 p-2 text-indigo-300 ring-1 ring-indigo-500/25">
                <Users className="h-4 w-4" />
              </div>
            </div>
            <p className="font-display mt-3 text-3xl font-bold tabular-nums text-white">
              {overview.total_students}
            </p>
            <p className="mt-1 text-xs text-slate-400">Active student accounts</p>
          </div>

          <div className="glass-card glass-card-hover rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-400">Skill Catalog Entries</p>
              <div className="rounded-xl bg-sky-500/15 p-2 text-sky-300 ring-1 ring-sky-500/25">
                <Database className="h-4 w-4" />
              </div>
            </div>
            <p className="font-display mt-3 text-3xl font-bold tabular-nums text-white">
              {overview.total_catalog_skills}
            </p>
            <p className="mt-1 text-xs text-slate-400">Canonical taxonomy skills</p>
          </div>

          <div className="glass-card glass-card-hover rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-400">Avg. Skill Genome Score</p>
              <div className="rounded-xl bg-emerald-500/15 p-2 text-emerald-300 ring-1 ring-emerald-500/25">
                <Cpu className="h-4 w-4" />
              </div>
            </div>
            <p className="font-display mt-3 text-3xl font-bold tabular-nums text-emerald-300">
              {overview.average_genome_score}%
            </p>
            <p className="mt-1 text-xs text-slate-400">Across all tracked profiles</p>
          </div>

          <div className="glass-card flex items-start gap-3 rounded-2xl p-5 sm:col-span-3">
            <div className="rounded-xl bg-indigo-500/15 p-2 text-indigo-300 ring-1 ring-indigo-500/25">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wider text-indigo-300 uppercase">
                RBAC & Governance Status
              </p>
              <p className="mt-1 text-sm text-slate-300">{overview.status}</p>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
