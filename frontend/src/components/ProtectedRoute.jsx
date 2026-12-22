import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function roleHomePath(role) {
  if (role === "admin") return "/admin/dashboard";
  if (role === "placement_officer") return "/placement/dashboard";
  return "/student/dashboard";
}

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070B14] text-slate-300">
        <div className="flex items-center gap-3">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-violet-500 border-t-transparent" />
          <span className="text-sm font-medium">Verifying secure session...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={roleHomePath(user.role)} replace />;
  }

  return children;
}
