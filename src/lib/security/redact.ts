export function redactSecrets(value: string): string {
  return value
    .replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, "Bearer [redacted]")
    .replace(/([?&]key=)[^&\s]+/gi, "$1[redacted]")
    .replace(/(api[_-]?key["']?\s*[:=]\s*["']?)[^"'\s]+/gi, "$1[redacted]")
    .replace(/sb_secret_[A-Za-z0-9._\-]+/g, "[redacted]")
    .replace(/eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}/g, "[redacted-jwt]");
}

export function logError(message: string, error?: unknown) {
  const detail = error instanceof Error ? error.message : error ? String(error) : "";
  console.error(message, detail ? redactSecrets(detail) : "");
}

export function safeErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "Scan failed.";
  return redactSecrets(message).slice(0, 500);
}
