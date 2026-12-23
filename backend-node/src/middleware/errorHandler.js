export function notFoundHandler(_req, res) {
  res.status(404).json({ detail: "Requested API endpoint was not found." });
}

export function errorHandler(err, _req, res, _next) {
  if (err?.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ detail: "Uploaded file exceeds maximum allowed size." });
  }

  const statusCode = err?.statusCode || err?.status || 500;
  const detail =
    typeof err?.message === "string" && err.message.trim()
      ? err.message
      : "Internal server error.";

  if (statusCode >= 500) {
    console.error("Express API error:", err);
  }

  return res.status(statusCode).json({ detail });
}
