import apiClient from "./client";

export async function fetchSkillGenome() {
  const { data } = await apiClient.get("/genome/me");
  return data;
}

export async function recalculateSkillGenome() {
  const { data } = await apiClient.post("/genome/recalculate");
  return data;
}

export async function fetchJobRoles() {
  const { data } = await apiClient.get("/careers/roles");
  return data;
}

export async function fetchSkillGaps(roleId = null) {
  const params = roleId ? { role_id: roleId } : {};
  const { data } = await apiClient.get("/careers/skill-gaps", { params });
  return data;
}

export async function refreshSkillGaps(roleId = null) {
  const params = roleId ? { role_id: roleId } : {};
  const { data } = await apiClient.post("/careers/skill-gaps/analyze", null, { params });
  return data;
}

export async function fetchIndustryDemand() {
  const { data } = await apiClient.get("/careers/industry-demand");
  return data;
}

export async function fetchCareerRecommendations() {
  const { data } = await apiClient.get("/careers/recommendations");
  return data;
}

export async function regenerateCareerRecommendations() {
  const { data } = await apiClient.post("/careers/recommendations/generate");
  return data;
}
