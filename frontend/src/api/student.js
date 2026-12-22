import apiClient from "./client";

export async function fetchStudentDashboard() {
  const { data } = await apiClient.get("/students/me/dashboard");
  return data;
}

export async function fetchStudentProfile() {
  const { data } = await apiClient.get("/students/me/profile");
  return data;
}

export async function updateStudentProfile(payload) {
  const { data } = await apiClient.put("/students/me/profile", payload);
  return data;
}

export async function addStudentSkill(payload) {
  const { data } = await apiClient.post("/students/me/skills", payload);
  return data;
}

export async function deleteStudentSkill(skillId) {
  await apiClient.delete(`/students/me/skills/${skillId}`);
}

export async function addStudentProject(payload) {
  const { data } = await apiClient.post("/students/me/projects", payload);
  return data;
}

export async function addStudentInternship(payload) {
  const { data } = await apiClient.post("/students/me/internships", payload);
  return data;
}

export async function addStudentCertification(payload) {
  const { data } = await apiClient.post("/students/me/certifications", payload);
  return data;
}

export async function fetchAdminOverview() {
  const { data } = await apiClient.get("/admin/overview");
  return data;
}

export async function fetchPlacementStudents() {
  const { data } = await apiClient.get("/placement/students");
  return data;
}
