import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { resetPassword, verifyResetToken } from "../api/auth";
import { extractApiError } from "../api/client";
import AuthLayout from "../components/AuthLayout";

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const urlToken = searchParams.get("token") || "";
  const [token, setToken] = useState(urlToken);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [verifying, setVerifying] = useState(Boolean(urlToken));
  const [tokenCheck, setTokenCheck] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [completedMessage, setCompletedMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function checkUrlToken() {
      if (!urlToken) {
        setVerifying(false);
        return;
      }
      setVerifying(true);
      try {
        const res = await verifyResetToken(urlToken);
        if (active) {
          setTokenCheck(res);
        }
      } catch (err) {
        if (active) {
          setTokenCheck({
            valid: false,
            message: extractApiError(err, "Unable to verify this reset token."),
          });
        }
      } finally {
        if (active) setVerifying(false);
      }
    }
    checkUrlToken();
    return () => {
      active = false;
    };
  }, [urlToken]);

  const passwordsMismatch =
    confirmPassword.length > 0 && newPassword !== confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedToken = token.trim();
    if (!trimmedToken) {
      setError("Please enter the password reset token.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match. Please re-enter them carefully.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await resetPassword({
        token: trimmedToken,
        new_password: newPassword,
      });
      setCompletedMessage(res.message);
    } catch (err) {
      setError(
        extractApiError(err, "Unable to reset password. Please verify your token and try again.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const goToLogin = () => {
    navigate("/login", {
      replace: true,
      state: {
        email: location.state?.email || "",
        resetSuccessMessage:
          completedMessage || "Password updated. Sign in with your new password.",
      },
    });
  };

  const invalidUrlToken = Boolean(urlToken) && !verifying && tokenCheck && !tokenCheck.valid;

  return (
    <AuthLayout maxWidth="max-w-md">
      <div className="glass-card rounded-2xl p-6 sm:p-8">
        <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400">
          <ShieldCheck className="h-5 w-5" />
        </div>

        <h1 className="font-display text-2xl font-bold text-white">Set a new password</h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Choose a strong password of at least 8 characters for your account.
          </p>

          {verifying && (
            <div className="mt-5 rounded-xl border border-slate-700/80 bg-slate-900/60 p-3.5 text-xs text-slate-300">
              Verifying reset link...
            </div>
          )}

          {tokenCheck?.valid && !completedMessage && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Verified reset link
                {tokenCheck.masked_email ? ` for ${tokenCheck.masked_email}` : ""}. Enter your new
                password below.
              </span>
            </div>
          )}

          {invalidUrlToken && (
            <div className="mt-5 space-y-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{tokenCheck.message}</span>
              </div>
              <Link
                to="/forgot-password"
                state={{ email: location.state?.email || "" }}
                className="inline-block rounded-lg border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 font-semibold text-rose-100 transition hover:bg-rose-500/30"
              >
                Request a new reset link
              </Link>
            </div>
          )}

          {error && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {completedMessage ? (
            <div className="mt-6 space-y-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-100">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <div>
                  <p className="font-semibold text-emerald-200">Password updated</p>
                  <p className="mt-1 text-emerald-100/90">{completedMessage}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={goToLogin}
                className="accent-gradient w-full rounded-xl py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:opacity-95"
              >
                Continue to Sign In
              </button>
            </div>
          ) : (
            !verifying &&
            !invalidUrlToken && (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {!urlToken && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="block text-xs font-medium text-slate-300">
                        Reset Token
                      </label>
                      <Link
                        to="/forgot-password"
                        className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
                      >
                        Need a token?
                      </Link>
                    </div>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-500" />
                      <input
                        type="text"
                        required
                        value={token}
                        onChange={(e) => setToken(e.target.value)}
                        placeholder="Paste your reset token"
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-900/70 py-2.5 pr-3.5 pl-10 font-mono text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    New Password (minimum 8 characters)
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-500" />
                    <input
                      type={showNewPassword ? "text" : "password"}
                      required
                      minLength={8}
                      maxLength={72}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password"
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-900/70 py-2.5 pr-10 pl-10 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={showNewPassword ? "Hide password" : "Show password"}
                      className="absolute top-2.5 right-3 text-slate-400 transition hover:text-slate-200"
                    >
                      {showNewPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-500" />
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      required
                      minLength={8}
                      maxLength={72}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-900/70 py-2.5 pr-10 pl-10 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                      className="absolute top-2.5 right-3 text-slate-400 transition hover:text-slate-200"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {passwordsMismatch && (
                    <p className="mt-1.5 text-[11px] text-rose-400">Passwords do not match.</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting || passwordsMismatch}
                  className="accent-gradient mt-2 w-full rounded-xl py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:opacity-95 disabled:opacity-60"
                >
                  {submitting ? "Updating password..." : "Reset Password"}
                </button>
              </form>
            )
          )}

          <div className="mt-6 border-t border-slate-800 pt-5 text-center">
            <Link
              to="/login"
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
