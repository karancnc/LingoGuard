import "server-only";

export type AuthMode = "supabase" | "development";

export function supabaseUrl(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
}

export function supabaseAnonKey(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    ""
  );
}

export function supabaseServiceKey(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || process.env.SUPABASE_SECRET_KEY?.trim() || "";
}

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl() && supabaseAnonKey());
}

export function authMode(): AuthMode {
  return isSupabaseConfigured() ? "supabase" : "development";
}

export function devAuthAllowed(): boolean {
  if (authMode() === "supabase") return false;
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEV_AUTH !== "true") return false;
  return true;
}

export function appUrl(): string {
  return (process.env.APP_URL?.trim() || "http://localhost:3000").replace(/\/$/, "");
}

export function maxPagesPerScan(): number {
  const parsed = Number(process.env.MAX_PAGES_PER_SCAN ?? 30);
  if (!Number.isFinite(parsed) || parsed < 1) return 30;
  return Math.min(100, Math.floor(parsed));
}

export function scanTimeoutMs(): number {
  const parsed = Number(process.env.SCAN_TIMEOUT_MS ?? 300_000);
  if (!Number.isFinite(parsed) || parsed < 10_000) return 300_000;
  return parsed;
}

export function screenshotBucket(): string {
  return process.env.SCREENSHOT_STORAGE_BUCKET?.trim() || "scan-screenshots";
}

export function allowLocalhostScans(): boolean {
  return process.env.SCAN_ALLOW_LOCALHOST === "true";
}

export function aiConfig() {
  const provider = (process.env.AI_PROVIDER?.trim() || "gemini").toLowerCase();
  return {
    provider,
    apiKey: process.env.AI_API_KEY?.trim() ?? "",
    baseUrl: process.env.AI_BASE_URL?.trim() ?? "",
    model: process.env.AI_MODEL?.trim() ?? "",
  };
}

export function aiConfigured(): boolean {
  return Boolean(aiConfig().apiKey);
}
