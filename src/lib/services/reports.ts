import { randomUUID } from "node:crypto";
import type { DataStore } from "@/lib/db/types";
import { buildPdfReport } from "@/lib/reports/pdf";
import { issuesToCsv } from "@/lib/reports/csv";
import { ServiceError } from "@/lib/services/errors";
import { reportKey, reportRoot, saveLocalFile } from "@/lib/scanner/screenshot-manager";
import { uploadStoredObject } from "@/lib/storage";

export async function generateReportForUser(userId: string, scanId: string, format: "csv" | "pdf", store: DataStore) {
  const scan = await store.getScan(userId, scanId);
  if (!scan) throw new ServiceError("Scan not found.", 404);
  if (scan.status !== "completed" && scan.status !== "failed") {
    throw new ServiceError("Reports are available after a scan finishes.", 409);
  }
  const project = await store.getProject(userId, scan.projectId);
  if (!project) throw new ServiceError("Project not found.", 404);
  const issues = await store.listIssues(userId, scanId);
  const pages = await store.listPages(scanId);
  const id = randomUUID();
  const key = reportKey(userId, id, format);
  const bytes = format === "csv"
    ? Buffer.from(issuesToCsv({ project, scan, issues }), "utf8")
    : Buffer.from(await buildPdfReport({ project, scan, issues, pages }));
  await saveLocalFile(reportRoot(), key, bytes);
  await uploadStoredObject(key, bytes, format === "csv" ? "text/csv; charset=utf-8" : "application/pdf");
  return store.createReport({
    id,
    scanId,
    userId,
    fileUrl: key,
    format,
    createdAt: new Date().toISOString(),
  });
}
