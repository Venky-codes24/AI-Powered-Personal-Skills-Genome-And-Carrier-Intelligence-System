import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Award, Search, TrendingUp, Users } from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import { fetchPlacementStudents } from "../api/student";

export default function PlacementDashboardPage() {
  const [payload, setPayload] = useState(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchPlacementStudents()
      .then(setPayload)
      .catch((err) => setError(err.response?.data?.detail || "Failed to load placement data."));
  }, []);

  const filteredStudents = useMemo(() => {
    if (!payload?.students) return [];
    const q = search.trim().toLowerCase();
    if (!q) return payload.students;
    return payload.students.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.department || "").toLowerCase().includes(q)
    );
  }, [payload, search]);

  const stats = useMemo(() => {
    const list = payload?.students || [];
    if (!list.length) return { avgGenome: 0, avgReadiness: 0, readyCount: 0 };
    const avgGenome =
      list.reduce((acc, s) => acc + Number(s.overall_genome_score || 0), 0) / list.length;
    const avgReadiness =
      list.reduce((acc, s) => acc + Number(s.placement_readiness_score || 0), 0) / list.length;
    const readyCount = list.filter((s) => Number(s.placement_readiness_score || 0) >= 70).length;
    return { avgGenome, avgReadiness, readyCount };
  }, [payload]);

  return (
    <DashboardLayout
      title="Placement Officer Dashboard"
      subtitle="Student readiness overview and batch talent visibility"
    >
      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!payload && !error && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="glass-card h-24 animate-pulse rounded-2xl" />
            ))}
          </div>
          <div className="glass-card h-64 animate-pulse rounded-2xl" />
        </div>
      )}

      {payload && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-3">
            <div className="glass-card glass-card-hover rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Batch Students</p>
                <Users className="h-4 w-4 text-indigo-400" />
              </div>
              <p className="font-display mt-2 text-2xl font-bold tabular-nums text-white">
                {payload.count}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                {stats.readyCount} with 70%+ readiness
              </p>
            </div>

            <div className="glass-card glass-card-hover rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Avg. Genome Score</p>
                <Award className="h-4 w-4 text-sky-400" />
              </div>
              <p className="font-display mt-2 text-2xl font-bold tabular-nums text-indigo-300">
                {stats.avgGenome.toFixed(1)}%
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Evidence-weighted average</p>
            </div>

            <div className="glass-card glass-card-hover col-span-2 rounded-2xl p-5 lg:col-span-1">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Avg. Placement Readiness</p>
                <TrendingUp className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="font-display mt-2 text-2xl font-bold tabular-nums text-emerald-300">
                {stats.avgReadiness.toFixed(1)}%
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Portfolio & skill readiness</p>
            </div>
          </div>

          <div className="glass-card overflow-hidden rounded-2xl">
            <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
              <h2 className="text-sm font-semibold text-white">
                Registered Students ({filteredStudents.length})
              </h2>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, email, or dept..."
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-900/70 py-2 pr-3 pl-8 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.08] bg-white/[0.02] text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-medium sm:px-6">Student</th>
                    <th className="px-5 py-3 font-medium sm:px-6">Department</th>
                    <th className="px-5 py-3 font-medium sm:px-6">Grad Year</th>
                    <th className="px-5 py-3 font-medium sm:px-6">CGPA</th>
                    <th className="px-5 py-3 font-medium sm:px-6">Genome Score</th>
                    <th className="px-5 py-3 font-medium sm:px-6">Placement Readiness</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                        {payload.students.length === 0
                          ? "No students registered yet."
                          : "No students match your search filter."}
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => (
                      <tr key={s.student_id} className="transition hover:bg-white/[0.02]">
                        <td className="px-5 py-3.5 sm:px-6">
                          <p className="font-semibold text-white">{s.full_name}</p>
                          <p className="text-[11px] text-slate-400">{s.email}</p>
                        </td>
                        <td className="px-5 py-3.5 text-slate-300 sm:px-6">
                          {s.department || "—"}
                        </td>
                        <td className="px-5 py-3.5 tabular-nums text-slate-300 sm:px-6">
                          {s.graduation_year || "—"}
                        </td>
                        <td className="px-5 py-3.5 tabular-nums text-slate-300 sm:px-6">
                          {s.cgpa ?? "—"}
                        </td>
                        <td className="px-5 py-3.5 font-semibold tabular-nums text-indigo-300 sm:px-6">
                          {s.overall_genome_score}%
                        </td>
                        <td className="px-5 py-3.5 sm:px-6">
                          <div className="flex items-center gap-2.5">
                            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-800">
                              <div
                                className="h-full rounded-full bg-emerald-400"
                                style={{
                                  width: `${Math.min(100, Number(s.placement_readiness_score))}%`,
                                }}
                              />
                            </div>
                            <span className="font-semibold tabular-nums text-emerald-300">
                              {s.placement_readiness_score}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
