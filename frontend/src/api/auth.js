import apiClient from "./client";

export async function loginUser(credentials) {
  const { data } = await apiClient.post("/auth/login", credentials);
  return data;
}

export async function registerStudent(payload) {
  const { data } = await apiClient.post("/auth/register", payload);
  return data;
}

export async function fetchCurrentUser() {
  const { data } = await apiClient.get("/auth/me");
  return data;
}

export async function requestPasswordReset(email) {
  const { data } = await apiClient.post("/auth/forgot-password", { email });
  return data;
}

export async function verifyResetToken(token) {
  const { data } = await apiClient.get("/auth/reset-password/verify", {
    params: { token },
  });
  return data;
}

export async function resetPassword({ token, new_password }) {
  const { data } = await apiClient.post("/auth/reset-password", {
    token,
    new_password,
  });
  return data;
}
