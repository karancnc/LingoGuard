import type { IssueRecord, Project, Scan } from "@/lib/domain";
import { categoryLabel } from "@/lib/format";

function cell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value);
  if (/[",\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

export function issuesToCsv(input: { project: Project; scan: Scan; issues: IssueRecord[] }): string {
  const headers = ["project", "scan_id", "category", "severity", "status", "language", "page_url", "selector", "source_text", "target_text", "title", "description", "recommendation", "confidence"];
  const rows = input.issues.map((issue) => [
    input.project.name,
    input.scan.id,
    categoryLabel(issue.category),
    issue.severity,
    issue.status,
    issue.language,
    pageUrl(issue),
    issue.elementSelector,
    issue.sourceText,
    issue.targetText,
    issue.title,
    issue.description,
    issue.aiRecommendation,
    issue.confidence,
  ].map(cell).join(","));
  return [headers.join(","), ...rows].join("\n");
}

function pageUrl(issue: IssueRecord): string {
  const value = issue.evidence.targetUrl ?? issue.evidence.sourceUrl;
  return typeof value === "string" ? value : "";
}
