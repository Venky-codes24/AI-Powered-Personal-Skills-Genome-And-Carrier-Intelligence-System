import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Mail,
} from "lucide-react";
import { requestPasswordReset } from "../api/auth";
import { extractApiError } from "../api/client";
import AuthLayout from "../components/AuthLayout";

export default function ForgotPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const [email, setEmail] = useState(location.state?.email || "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const data = await requestPasswordReset(email.trim());
      setResult(data);
    } catch (err) {
      setError(
        extractApiError(err, "Unable to process password reset request. Please try again.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyToken = async () => {
    if (!result?.dev_reset_token) return;
    try {
      await navigator.clipboard.writeText(result.dev_reset_token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleResetNow = () => {
    if (!result?.dev_reset_token) return;
    navigate(`/reset-password?token=${encodeURIComponent(result.dev_reset_token)}`, {
      state: { email: email.trim() },
    });
  };

  return (
    <AuthLayout maxWidth="max-w-md">
      <div className="glass-card rounded-2xl p-6 sm:p-8">
        <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400">
          <KeyRound className="h-5 w-5" />
        </div>

        <h1 className="font-display text-2xl font-bold text-white">Forgot your password?</h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Enter your registered email address and we will prepare instructions to reset your
            password.
          </p>

          {error && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {!result ? (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-500" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@college.edu"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-900/70 py-2.5 pr-3.5 pl-10 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="accent-gradient mt-2 w-full rounded-xl py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:opacity-95 disabled:opacity-60"
              >
                {submitting ? "Sending instructions..." : "Send Reset Instructions"}
              </button>
            </form>
          ) : (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-100">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <div className="space-y-1">
                    <p className="font-semibold text-emerald-200">Reset request submitted</p>
                    <p className="text-emerald-100/90">{result.message}</p>
                    <p className="text-emerald-200/80">
                      {result.email_sent
                        ? `Check ${email} for your reset link (expires in ${result.expires_in_minutes} minutes).`
                        : `Reset links expire in ${result.expires_in_minutes} minutes.`}
                    </p>
                  </div>
                </div>
              </div>

              {result.dev_reset_token && (
                <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4">
                  <p className="text-[11px] font-semibold tracking-wide text-indigo-300 uppercase">
                    Development Mode — Direct Reset Ready
                  </p>
                  <p className="mt-1 text-xs text-slate-300">
                    SMTP email delivery is not configured in this local environment. Use the button
                    below to reset your password directly, or copy the reset token.
                  </p>

                  <button
                    type="button"
                    onClick={handleResetNow}
                    className="accent-gradient mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:opacity-95"
                  >
                    <span>Reset Password Now</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-slate-700/80 bg-slate-900/80 px-3 py-2">
                    <code className="truncate text-[11px] text-slate-300">
                      {result.dev_reset_token}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyToken}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:border-indigo-500/50"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setError("");
                  }}
                  className="font-medium text-slate-400 transition hover:text-slate-200"
                >
                  Try a different email
                </button>
                <Link
                  to="/reset-password"
                  state={{ email: email.trim() }}
                  className="font-semibold text-indigo-400 transition hover:text-indigo-300"
                >
                  Enter reset token manually
                </Link>
              </div>
            </div>
          )}

          <div className="mt-6 border-t border-slate-800 pt-5 text-center">
            <Link
              to="/login"
              state={{ email: email.trim() }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 transition hover:text-indigo-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Sign In</span>
            </Link>
          </div>
        </div>
    </AuthLayout>
  );
}
