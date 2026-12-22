import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  Award,
  BarChart3,
  Briefcase,
  Compass,
  Cpu,
  FileText,
  GitBranch,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareCode,
  ShieldCheck,
  UserCircle,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import BrandLogo from "./BrandLogo";

const NAV_GROUPS_BY_ROLE = {
  student: [
    {
      section: "Workspace",
      items: [
        { label: "Overview", to: "/student/dashboard", icon: LayoutDashboard },
        { label: "Profile & Portfolio", to: "/student/profile", icon: UserCircle },
      ],
    },
    {
      section: "Signal Analyzers",
      items: [
        { label: "Resume Analyzer", to: "/student/resume", icon: FileText },
        { label: "GitHub Analyzer", to: "/student/github", icon: GitBranch },
        { label: "Skill Discovery", to: "/student/hidden-skills", icon: Award },
        { label: "Skill Assessments", to: "/student/assessments", icon: ShieldCheck },
      ],
    },
    {
      section: "Intelligence Core",
      items: [
        { label: "Skill Genome", to: "/student/genome", icon: Cpu },
        { label: "Skill Gaps", to: "/student/skill-gaps", icon: Activity },
        { label: "Career Matches", to: "/student/careers", icon: Briefcase },
      ],
    },
    {
      section: "Career Accelerator",
      items: [
        { label: "Learning Roadmap", to: "/student/roadmap", icon: Compass },
        { label: "AI Interview Prep", to: "/student/interview", icon: MessageSquareCode },
      ],
    },
  ],
  placement_officer: [
    {
      section: "Placement Cell",
      items: [{ label: "Placement Overview", to: "/placement/dashboard", icon: BarChart3 }],
    },
  ],
  admin: [
    {
      section: "Administration",
      items: [{ label: "Admin Console", to: "/admin/dashboard", icon: ShieldCheck }],
    },
  ],
};

export default function DashboardLayout({ title, subtitle, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navGroups = NAV_GROUPS_BY_ROLE[user?.role] || NAV_GROUPS_BY_ROLE.student;
  const isStudent = (user?.role || "student") === "student";

  const MOBILE_QUICK_NAV = [
    { label: "Home", to: "/student/dashboard", icon: LayoutDashboard },
    { label: "Genome", to: "/student/genome", icon: Cpu },
    { label: "Gaps", to: "/student/skill-gaps", icon: Activity },
    { label: "Interview", to: "/student/interview", icon: MessageSquareCode },
  ];

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const renderNavLinks = () => (
    <nav className="mt-4 space-y-5 px-3 pb-4">
      {navGroups.map((group) => (
        <div key={group.section}>
          <p className="mb-1.5 px-3 font-mono text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            {group.section}
          </p>
          <div className="space-y-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition ${
                      isActive
                        ? "bg-gradient-to-r from-indigo-500/20 to-cyan-500/10 text-white ring-1 ring-indigo-500/35 shadow-sm"
                        : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={`h-4 w-4 shrink-0 transition ${
                          isActive
                            ? "text-cyan-300"
                            : "text-slate-500 group-hover:text-slate-300"
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="bg-genome-grid min-h-screen overflow-x-hidden bg-[#060911] text-slate-100 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/[0.08] bg-[#080C16]/95 backdrop-blur-md lg:flex">
        <div className="flex h-16 items-center border-b border-white/[0.08] px-5">
          <BrandLogo to="/" />
        </div>

        <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>

        <div className="border-t border-slate-800/80 p-4">
          <div className="rounded-xl border border-slate-800/90 bg-slate-900/75 p-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500/25 to-cyan-500/20 text-indigo-300 ring-1 ring-indigo-500/30">
                <GraduationCap className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">{user?.full_name}</p>
                <p className="truncate text-[11px] capitalize text-slate-400">
                  {user?.role?.replace("_", " ")}
                </p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700/80 bg-slate-950/50 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-slate-800 bg-[#070B16]">
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
              <BrandLogo to="/" />
              <button
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>
            <div className="border-t border-slate-800 p-4">
              <div className="mb-3 flex items-center gap-2.5 px-1">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-300">
                  <GraduationCap className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{user?.full_name}</p>
                  <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#060911]/88 px-3.5 backdrop-blur-md sm:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/60 text-slate-300 hover:bg-slate-800 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display truncate text-sm font-semibold text-white sm:text-lg">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden truncate text-xs text-slate-400 sm:block">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="hidden items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-medium text-emerald-300 md:inline-flex">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              AI Intelligence Active
            </span>
            <Link
              to={isStudent ? "/student/profile" : "#"}
              className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/75 px-2.5 py-2 text-xs font-medium text-slate-200 transition hover:border-indigo-500/40 sm:px-3 sm:py-1.5"
            >
              <Users className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
              <span className="hidden max-w-[140px] truncate sm:inline">{user?.email}</span>
              <span className="max-w-[78px] truncate sm:hidden">
                {user?.full_name?.split(" ")[0] || "Profile"}
              </span>
            </Link>
          </div>
        </header>

        <main className={`flex-1 p-3.5 sm:p-6 lg:p-8 ${isStudent ? "pb-24 lg:pb-8" : ""}`}>
          {children}
        </main>

        {/* Mobile Bottom Quick Navigation */}
        {isStudent && (
          <nav
            aria-label="Mobile quick navigation"
            className="fixed right-0 bottom-0 left-0 z-40 grid grid-cols-5 border-t border-slate-800/90 bg-[#070B16]/95 px-1 py-1.5 backdrop-blur-md lg:hidden"
          >
            {MOBILE_QUICK_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium transition ${
                      isActive ? "text-cyan-300" : "text-slate-400 hover:text-slate-200"
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-slate-400 hover:text-slate-200"
            >
              <Menu className="h-4 w-4" />
              <span>More</span>
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
