import { SEVERITY_WEIGHTS } from "@/lib/constants";
import type { Severity } from "@/lib/domain";

export function qualityScore(issues: { severity: Severity }[]): number {
  const penalty = issues.reduce((sum, issue) => sum + SEVERITY_WEIGHTS[issue.severity], 0);
  return Math.max(0, Math.round(100 - Math.min(100, penalty)));
}
