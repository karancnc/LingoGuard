import "server-only";
import { executeScan } from "@/lib/scanner/execute-scan";
import { getWorkerStore } from "@/lib/db";
import { logError } from "@/lib/security/redact";

let started = false;

export function startScanWorker() {
  if (started) return;
  started = true;
  void loop();
}

async function loop() {
  for (;;) {
    try {
      const scan = await getWorkerStore().claimNextPendingScan();
      if (scan) await executeScan(scan.id);
      else await delay(2000);
    } catch (error) {
      logError("Scan worker iteration failed", error);
      await delay(5000);
    }
  }
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
