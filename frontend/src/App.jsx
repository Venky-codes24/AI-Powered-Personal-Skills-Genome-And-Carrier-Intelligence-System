import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import StudentDashboardPage from "./pages/StudentDashboardPage";
import StudentProfilePage from "./pages/StudentProfilePage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import PlacementDashboardPage from "./pages/PlacementDashboardPage";
import ResumeAnalyzerPage from "./pages/ResumeAnalyzerPage";
import GitHubAnalyzerPage from "./pages/GitHubAnalyzerPage";
import HiddenSkillsPage from "./pages/HiddenSkillsPage";
import SkillAssessmentsPage from "./pages/SkillAssessmentsPage";
import SkillGenomePage from "./pages/SkillGenomePage";
import SkillGapAnalyzerPage from "./pages/SkillGapAnalyzerPage";
import CareerRecommendationsPage from "./pages/CareerRecommendationsPage";
import LearningRoadmapPage from "./pages/LearningRoadmapPage";
import InterviewPrepPage from "./pages/InterviewPrepPage";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Student Protected Routes */}
          <Route
            path="/student/dashboard"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <StudentDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/profile"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <StudentProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/genome"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <SkillGenomePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/resume"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <ResumeAnalyzerPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/github"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <GitHubAnalyzerPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/hidden-skills"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <HiddenSkillsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/assessments"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <SkillAssessmentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/skill-gaps"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <SkillGapAnalyzerPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/careers"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <CareerRecommendationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/roadmap"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <LearningRoadmapPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/interview"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <InterviewPrepPage />
              </ProtectedRoute>
            }
          />

          {/* Admin & Placement Officer Routes */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/placement/dashboard"
            element={
              <ProtectedRoute allowedRoles={["placement_officer", "admin"]}>
                <PlacementDashboardPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
