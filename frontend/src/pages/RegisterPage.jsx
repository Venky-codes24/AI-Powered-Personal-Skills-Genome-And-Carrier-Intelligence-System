import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, Building2, Eye, EyeOff, GraduationCap, Lock, Mail, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { extractApiError } from "../api/client";
import AuthLayout from "../components/AuthLayout";

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    college_name: "",
    department: "",
    graduation_year: "2027",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await register({
        full_name: form.full_name,
        email: form.email,
        password: form.password,
        college_name: form.college_name || null,
        department: form.department || null,
        graduation_year: form.graduation_year ? Number(form.graduation_year) : null,
      });
      navigate("/student/dashboard", { replace: true });
    } catch (err) {
      setError(
        extractApiError(
          err,
          "Registration failed. Please check your details and ensure the backend is running."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout maxWidth="max-w-lg">
      <div className="glass-card rounded-2xl p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-white">Create your Student account</h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Initialize your Personal Skill Genome profile and career workspace.
        </p>

          {error && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Full Name</label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-500" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={form.full_name}
                    onChange={handleChange("full_name")}
                    placeholder="Priya Nair"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-900/70 py-2.5 pr-3.5 pl-10 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-500" />
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={handleChange("email")}
                    placeholder="priya@university.edu"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-900/70 py-2.5 pr-3.5 pl-10 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Password (minimum 8 characters)
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-slate-500" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    maxLength={72}
                    value={form.password}
                    onChange={handleChange("password")}
                    placeholder="At least 8 characters"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-900/70 py-2.5 pr-10 pl-10 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute top-2.5 right-3 flex h-7 w-7 items-center justify-center text-slate-400 transition hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {form.password.length > 0 && form.password.length < 8 && (
                  <p className="mt-1 text-[11px] text-amber-300">
                    Add {8 - form.password.length} more character(s)
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  College / Institution
                </label>
                <div className="relative">
                  <Building2 className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-500" />
                  <input
                    type="text"
                    value={form.college_name}
                    onChange={handleChange("college_name")}
                    placeholder="Institute of Engineering & Technology"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-900/70 py-2.5 pr-3.5 pl-10 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Department
                </label>
                <input
                  type="text"
                  value={form.department}
                  onChange={handleChange("department")}
                  placeholder="CSE (AI & ML)"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Graduation Year
                </label>
                <div className="relative">
                  <GraduationCap className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-500" />
                  <input
                    type="number"
                    min={2020}
                    max={2035}
                    value={form.graduation_year}
                    onChange={handleChange("graduation_year")}
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-900/70 py-2.5 pr-3.5 pl-10 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="accent-gradient mt-2 w-full rounded-xl py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:opacity-95 disabled:opacity-60"
            >
              {submitting ? "Creating account..." : "Create Student Account"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-400">
            Already registered?{" "}
            <Link to="/login" className="font-semibold text-indigo-400 hover:text-indigo-300">
              Sign in here
            </Link>
          </p>
        </div>
    </AuthLayout>
  );
}
