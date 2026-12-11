import type { IssueDraft } from "@/lib/domain";

export function dedupeIssues(issues: IssueDraft[]): IssueDraft[] {
  const seen = new Set<string>();
  const result: IssueDraft[] = [];
  for (const issue of issues) {
    const key = [
      issue.category,
      issue.language,
      issue.pageUrl,
      issue.elementSelector ?? "",
      issue.sourceText ?? "",
      issue.targetText ?? "",
      String(issue.evidence.viewport ?? ""),
    ].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(issue);
  }
  return result;
}

export function severityRank(severity: string): number {
  switch (severity) {
    case "critical":
      return 0;
    case "high":
      return 1;
    case "medium":
      return 2;
    default:
      return 3;
  }
}
