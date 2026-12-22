import apiClient from "./client";

export async function fetchMyRoadmaps() {
  const { data } = await apiClient.get("/roadmap/me");
  return data;
}

export async function generateRoadmap(payload = {}) {
  const { data } = await apiClient.post("/roadmap/generate", payload);
  return data;
}

export async function toggleRoadmapStep(roadmapId, stepId, completed) {
  const { data } = await apiClient.patch(`/roadmap/${roadmapId}/steps/${stepId}`, {
    completed,
  });
  return data;
}

export async function deleteRoadmap(roadmapId) {
  await apiClient.delete(`/roadmap/${roadmapId}`);
}

export async function fetchInterviewTopics() {
  const { data } = await apiClient.get("/interview/topics");
  return data;
}

export async function startInterviewSession(payload) {
  const { data } = await apiClient.post("/interview/sessions/start", payload);
  return data;
}

export async function fetchInterviewSession(sessionId) {
  const { data } = await apiClient.get(`/interview/sessions/${sessionId}`);
  return data;
}

export async function submitInterviewAnswer(sessionId, payload) {
  const { data } = await apiClient.post(`/interview/sessions/${sessionId}/answer`, payload);
  return data;
}
