import apiClient from "./client";

export async function uploadResume(file, targetRole = "") {
  const formData = new FormData();
  formData.append("file", file);
  if (targetRole) {
    formData.append("target_role", targetRole);
  }
  const { data } = await apiClient.post("/resumes/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 30000,
  });
  return data;
}

export async function fetchLatestResume() {
  const { data } = await apiClient.get("/resumes/latest");
  return data;
}

export async function downloadResumeReport(resumeId) {
  const response = await apiClient.get(`/resumes/${resumeId}/report`, {
    responseType: "blob",
  });
  return response.data;
}

export async function connectGitHub(payload) {
  const { data } = await apiClient.post("/github/connect", payload, { timeout: 30000 });
  return data;
}

export async function fetchMyGitHub() {
  const { data } = await apiClient.get("/github/me");
  return data;
}

export async function discoverHiddenSkills() {
  const { data } = await apiClient.post("/skills/discover");
  return data;
}

export async function fetchDiscoveredSkills() {
  const { data } = await apiClient.get("/skills/discovered");
  return data;
}

export async function fetchAssessments() {
  const { data } = await apiClient.get("/assessments");
  return data;
}

export async function fetchAssessmentDetail(assessmentId) {
  const { data } = await apiClient.get(`/assessments/${assessmentId}`);
  return data;
}

export async function submitAssessment(assessmentId, payload) {
  const { data } = await apiClient.post(`/assessments/${assessmentId}/submit`, payload);
  return data;
}

export async function generateDynamicAssessment(payload) {
  const { data } = await apiClient.post("/assessments/generate", payload);
  return data;
}
