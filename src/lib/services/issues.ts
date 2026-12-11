import type { IssueStatus } from "@/lib/domain";
import type { DataStore } from "@/lib/db/types";
import { ServiceError } from "@/lib/services/errors";
import { issueStatusSchema } from "@/lib/validations/schemas";

export async function updateIssueForUser(userId: string, issueId: string, input: unknown, store: DataStore) {
  const parsed = issueStatusSchema.safeParse(input);
  if (!parsed.success) throw new ServiceError("Choose open, in review, fixed, or ignored.", 400);
  return store.updateIssueStatus(userId, issueId, parsed.data.status as IssueStatus);
}

export async function cancelScanForUser(userId: string, scanId: string, store: DataStore) {
  const scan = await store.getScan(userId, scanId);
  if (!scan) return null;
  if (scan.status === "completed" || scan.status === "failed" || scan.status === "cancelled") return scan;
  return store.updateScan(scanId, { status: "cancelled", completedAt: new Date().toISOString() }, userId);
}
