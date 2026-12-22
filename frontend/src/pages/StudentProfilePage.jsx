import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Plus, Trash2 } from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import {
  addStudentCertification,
  addStudentInternship,
  addStudentProject,
  addStudentSkill,
  deleteStudentSkill,
  fetchStudentProfile,
  updateStudentProfile,
} from "../api/student";

const CATEGORIES = [
  "Programming Languages",
  "Web Development",
  "Artificial Intelligence",
  "Machine Learning",
  "Data Science",
  "Databases",
  "Cloud Computing",
  "Software Development",
  "Problem Solving",
  "Development Tools",
];

export default function StudentProfilePage() {
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({});
  const [skillInput, setSkillInput] = useState({
    skill_name: "",
    category: "Programming Languages",
    self_reported_level: "intermediate",
  });
  const [projectInput, setProjectInput] = useState({
    title: "",
    description: "",
    tech_stack: "",
    repo_url: "",
  });
  const [internshipInput, setInternshipInput] = useState({
    company_name: "",
    role_title: "",
    description: "",
  });
  const [certInput, setCertInput] = useState({
    title: "",
    issuing_organization: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeSection, setActiveSection] = useState("ALL");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const loadProfile = async () => {
    try {
      const data = await fetchStudentProfile();
      setProfile(data);
      setForm({
        full_name: data.full_name || "",
        phone_number: data.phone_number || "",
        college_name: data.college_name || "",
        department: data.department || "",
        graduation_year: data.graduation_year || "",
        cgpa: data.cgpa ?? "",
        headline: data.headline || "",
        bio: data.bio || "",
        career_interests: (data.career_interests || []).join(", "),
        github_url: data.github_url || "",
        linkedin_url: data.linkedin_url || "",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.response?.data?.detail || "Unable to load student profile.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: "", message: "" });
    try {
      const updated = await updateStudentProfile({
        full_name: form.full_name,
        phone_number: form.phone_number || null,
        college_name: form.college_name || null,
        department: form.department || null,
        graduation_year: form.graduation_year ? Number(form.graduation_year) : null,
        cgpa: form.cgpa !== "" ? Number(form.cgpa) : null,
        headline: form.headline || null,
        bio: form.bio || null,
        career_interests: form.career_interests
          ? form.career_interests
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
        github_url: form.github_url || null,
        linkedin_url: form.linkedin_url || null,
      });
      setProfile(updated);
      setFeedback({ type: "success", message: "Profile updated and Skill Genome scores refreshed." });
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.response?.data?.detail || "Failed to update profile.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddSkill = async (e) => {
    e.preventDefault();
    if (!skillInput.skill_name.trim()) return;
    try {
      await addStudentSkill(skillInput);
      setSkillInput((prev) => ({ ...prev, skill_name: "" }));
      await loadProfile();
      setFeedback({ type: "success", message: "Skill added to your profile." });
    } catch (err) {
      setFeedback({ type: "error", message: err.response?.data?.detail || "Failed to add skill." });
    }
  };

  const handleDeleteSkill = async (id) => {
    try {
      await deleteStudentSkill(id);
      await loadProfile();
    } catch (err) {
      setFeedback({ type: "error", message: "Failed to remove skill." });
    }
  };

  const handleAddProject = async (e) => {
    e.preventDefault();
    try {
      await addStudentProject({
        title: projectInput.title,
        description: projectInput.description,
        tech_stack: projectInput.tech_stack
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        repo_url: projectInput.repo_url || null,
      });
      setProjectInput({ title: "", description: "", tech_stack: "", repo_url: "" });
      await loadProfile();
      setFeedback({ type: "success", message: "Project added successfully." });
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.response?.data?.detail || "Project description must be at least 10 chars.",
      });
    }
  };

  const handleAddInternship = async (e) => {
    e.preventDefault();
    try {
      await addStudentInternship(internshipInput);
      setInternshipInput({ company_name: "", role_title: "", description: "" });
      await loadProfile();
      setFeedback({ type: "success", message: "Internship added successfully." });
    } catch {
      setFeedback({ type: "error", message: "Could not add internship." });
    }
  };

  const handleAddCert = async (e) => {
    e.preventDefault();
    try {
      await addStudentCertification(certInput);
      setCertInput({ title: "", issuing_organization: "" });
      await loadProfile();
      setFeedback({ type: "success", message: "Certification added successfully." });
    } catch {
      setFeedback({ type: "error", message: "Could not add certification." });
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Student Profile" subtitle="Loading profile details...">
        <div className="glass-card h-64 animate-pulse rounded-2xl p-6" />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Profile & Portfolio Management"
      subtitle={`Profile completion: ${profile?.profile_completion_percentage || 0}% · Genome Score: ${
        profile?.overall_genome_score || 0
      }%`}
    >
      {feedback.message && (
        <div
          className={`mb-6 flex items-center gap-2.5 rounded-xl border p-3.5 text-xs ${
            feedback.type === "error"
              ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
          }`}
        >
          {feedback.type === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Friendly Section Filter Pills */}
      <div className="mb-5 flex flex-wrap gap-2">
        {[
          { key: "ALL", label: "All Sections" },
          { key: "info", label: "Basic Info" },
          { key: "skills", label: `Skills (${profile?.skills?.length || 0})` },
          {
            key: "portfolio",
            label: `Projects & Exp (${
              (profile?.projects?.length || 0) +
              (profile?.internships?.length || 0) +
              (profile?.certifications?.length || 0)
            })`,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveSection(tab.key)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeSection === tab.key
                ? "accent-gradient text-white shadow-md shadow-indigo-600/20"
                : "border border-slate-800 bg-slate-900/70 text-slate-300 hover:bg-slate-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Profile Form */}
        {(activeSection === "ALL" || activeSection === "info") && (
        <form
          onSubmit={handleSaveProfile}
          className={`glass-card rounded-2xl p-5 sm:p-6 ${
            activeSection === "info" ? "lg:col-span-3" : "lg:col-span-2"
          }`}
        >
          <h2 className="text-base font-semibold text-white">Academic & Contact Information</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Full Name</label>
              <input
                type="text"
                required
                value={form.full_name || ""}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Phone Number</label>
              <input
                type="text"
                value={form.phone_number || ""}
                onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
                placeholder="+91 9876543210"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">College Name</label>
              <input
                type="text"
                value={form.college_name || ""}
                onChange={(e) => setForm({ ...form, college_name: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Department</label>
              <input
                type="text"
                value={form.department || ""}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Graduation Year</label>
              <input
                type="number"
                value={form.graduation_year || ""}
                onChange={(e) => setForm({ ...form, graduation_year: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">CGPA (0 - 10)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="10"
                value={form.cgpa ?? ""}
                onChange={(e) => setForm({ ...form, cgpa: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-slate-400">Headline</label>
              <input
                type="text"
                value={form.headline || ""}
                onChange={(e) => setForm({ ...form, headline: e.target.value })}
                placeholder="Final-Year AIML Student | Python & React Developer"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">GitHub URL</label>
              <input
                type="url"
                value={form.github_url || ""}
                onChange={(e) => setForm({ ...form, github_url: e.target.value })}
                placeholder="https://github.com/username"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">LinkedIn URL</label>
              <input
                type="url"
                value={form.linkedin_url || ""}
                onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })}
                placeholder="https://linkedin.com/in/username"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-slate-400">
                Career Interests (comma-separated)
              </label>
              <input
                type="text"
                value={form.career_interests || ""}
                onChange={(e) => setForm({ ...form, career_interests: e.target.value })}
                placeholder="AI/ML Engineer, Backend Developer, Data Scientist"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-slate-400">Bio / Summary</label>
              <textarea
                rows={3}
                value={form.bio || ""}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="accent-gradient mt-5 min-h-[44px] w-full rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60 sm:w-auto"
          >
            {saving ? "Saving..." : "Save Profile Changes"}
          </button>
        </form>
        )}

        {/* Self-Declared Skills Card */}
        {(activeSection === "ALL" || activeSection === "skills") && (
        <div
          className={`glass-card rounded-2xl p-5 sm:p-6 ${
            activeSection === "skills" ? "lg:col-span-3" : ""
          }`}
        >
          <h2 className="text-base font-semibold text-white">Technical Skills</h2>
          <p className="mt-1 text-xs text-slate-400">
            Self-reported skills start unverified until validated via assessments or GitHub/project
            evidence.
          </p>

          <form onSubmit={handleAddSkill} className="mt-4 space-y-2.5">
            <input
              type="text"
              placeholder="e.g., Python, FastAPI, SQL"
              value={skillInput.skill_name}
              onChange={(e) => setSkillInput({ ...skillInput, skill_name: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select
                value={skillInput.category}
                onChange={(e) => setSkillInput({ ...skillInput, category: e.target.value })}
                className="rounded-xl border border-slate-700 bg-slate-900/70 px-2.5 py-2 text-xs text-white focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={skillInput.self_reported_level}
                onChange={(e) =>
                  setSkillInput({ ...skillInput, self_reported_level: e.target.value })
                }
                className="rounded-xl border border-slate-700 bg-slate-900/70 px-2.5 py-2 text-xs text-white focus:outline-none"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="expert">Expert</option>
              </select>
            </div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/15 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Skill
            </button>
          </form>

          <div className="mt-5 max-h-72 space-y-2 overflow-y-auto pr-1">
            {profile?.skills?.length === 0 && (
              <p className="text-xs text-slate-500">No skills added yet.</p>
            )}
            {profile?.skills?.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2"
              >
                <div>
                  <p className="text-xs font-semibold text-white">{s.skill_name}</p>
                  <p className="text-[11px] text-slate-400">
                    {s.self_reported_level} · {s.validation_status.replace("_", " ")}
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteSkill(s.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                  title="Remove skill"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
        )}
      </div>

      {/* Portfolio Additions */}
      {(activeSection === "ALL" || activeSection === "portfolio") && (
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Projects */}
        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <h3 className="text-sm font-semibold text-white">Projects ({profile?.projects?.length || 0})</h3>
          <form onSubmit={handleAddProject} className="mt-3 space-y-2.5">
            <input
              type="text"
              required
              placeholder="Project title"
              value={projectInput.title}
              onChange={(e) => setProjectInput({ ...projectInput, title: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs text-white"
            />
            <textarea
              rows={2}
              required
              minLength={10}
              placeholder="Describe architecture, ML model, or outcome (min 10 chars)..."
              value={projectInput.description}
              onChange={(e) => setProjectInput({ ...projectInput, description: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Tech stack (comma-separated)"
              value={projectInput.tech_stack}
              onChange={(e) => setProjectInput({ ...projectInput, tech_stack: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              className="w-full rounded-xl border border-slate-700 bg-slate-800 py-2 text-xs font-semibold text-white hover:bg-slate-700"
            >
              + Add Project
            </button>
          </form>
          <div className="mt-4 space-y-2">
            {profile?.projects?.map((p) => (
              <div key={p.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                <p className="text-xs font-semibold text-white">{p.title}</p>
                <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">{p.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Internships */}
        <div className="glass-card rounded-2xl p-6">
          <h3 className="text-sm font-semibold text-white">
            Internships ({profile?.internships?.length || 0})
          </h3>
          <form onSubmit={handleAddInternship} className="mt-3 space-y-2.5">
            <input
              type="text"
              required
              placeholder="Company name"
              value={internshipInput.company_name}
              onChange={(e) =>
                setInternshipInput({ ...internshipInput, company_name: e.target.value })
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              placeholder="Role title"
              value={internshipInput.role_title}
              onChange={(e) =>
                setInternshipInput({ ...internshipInput, role_title: e.target.value })
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs text-white"
            />
            <textarea
              rows={2}
              placeholder="Key responsibilities..."
              value={internshipInput.description}
              onChange={(e) =>
                setInternshipInput({ ...internshipInput, description: e.target.value })
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              className="w-full rounded-xl border border-slate-700 bg-slate-800 py-2 text-xs font-semibold text-white hover:bg-slate-700"
            >
              + Add Internship
            </button>
          </form>
          <div className="mt-4 space-y-2">
            {profile?.internships?.map((i) => (
              <div key={i.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                <p className="text-xs font-semibold text-white">{i.role_title}</p>
                <p className="text-[11px] text-slate-400">{i.company_name}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Certifications */}
        <div className="glass-card rounded-2xl p-6">
          <h3 className="text-sm font-semibold text-white">
            Certifications ({profile?.certifications?.length || 0})
          </h3>
          <form onSubmit={handleAddCert} className="mt-3 space-y-2.5">
            <input
              type="text"
              required
              placeholder="Certification title"
              value={certInput.title}
              onChange={(e) => setCertInput({ ...certInput, title: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              placeholder="Issuing organization"
              value={certInput.issuing_organization}
              onChange={(e) =>
                setCertInput({ ...certInput, issuing_organization: e.target.value })
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              className="w-full rounded-xl border border-slate-700 bg-slate-800 py-2 text-xs font-semibold text-white hover:bg-slate-700"
            >
              + Add Certification
            </button>
          </form>
          <div className="mt-4 space-y-2">
            {profile?.certifications?.map((c) => (
              <div key={c.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                <p className="text-xs font-semibold text-white">{c.title}</p>
                <p className="text-[11px] text-slate-400">{c.issuing_organization}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      )}
    </DashboardLayout>
  );
}
