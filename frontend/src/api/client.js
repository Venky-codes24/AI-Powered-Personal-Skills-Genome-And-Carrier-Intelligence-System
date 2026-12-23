import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 45000,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("sg_access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("sg_access_token");
      localStorage.removeItem("sg_user");
    }
    return Promise.reject(error);
  }
);

export function extractApiError(err, fallbackMessage = "Request failed. Please try again.") {
  if (!err?.response) {
    return "Cannot reach the backend API server. Make sure FastAPI is running on port 8000.";
  }

  const { status, data } = err.response;
  const detail = data?.detail;
  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }

  if (status === 502 || status === 504 || (status === 500 && !data)) {
    return "Backend API is unreachable (port 8000). Start the FastAPI server and try again.";
  }

  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        const field = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : null;
        return field ? `${field}: ${item.msg}` : item.msg;
      })
      .join(" | ");
  }

  return fallbackMessage;
}

export default apiClient;
