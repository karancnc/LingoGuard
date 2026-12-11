export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.VERCEL) return;
  if (process.env.SCAN_WORKER_MODE === "external" || process.env.SCAN_WORKER_MODE === "off") return;
  const { startScanWorker } = await import("@/lib/scanner/worker");
  startScanWorker();
}
