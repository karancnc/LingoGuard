import { isUser, jsonError, jsonOk, requireUser } from "@/lib/api";
import { getRequestStore } from "@/lib/db";
import type { IssueCategory, IssueStatus, Severity } from "@/lib/domain";

interface Context {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: Context) {
  const user = await requireUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  const store = await getRequestStore();
  const scan = await store.getScan(user.id, id);
  if (!scan) return jsonError("Scan not found.", 404);
  const url = new URL(request.url);
  const language = url.searchParams.get("language");
  const severity = url.searchParams.get("severity") as Severity | null;
  const category = url.searchParams.get("category") as IssueCategory | null;
  const status = url.searchParams.get("status") as IssueStatus | null;
  const page = url.searchParams.get("page");
  let issues = await store.listIssues(user.id, id);
  if (language) issues = issues.filter((issue) => issue.language === language);
  if (severity) issues = issues.filter((issue) => issue.severity === severity);
  if (category) issues = issues.filter((issue) => issue.category === category);
  if (status) issues = issues.filter((issue) => issue.status === status);
  if (page) issues = issues.filter((issue) => JSON.stringify(issue.evidence).includes(page) || issue.elementSelector?.includes(page));
  return jsonOk({ issues });
}
