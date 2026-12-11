import { notFound, redirect } from "next/navigation";
import { IssueDetail } from "@/components/issues/issue-detail";
import { getCurrentUser } from "@/lib/auth";
import { getRequestStore } from "@/lib/db";

export const instant = false;

export default async function IssuePage({ params }: { params: Promise<{ id: string; issueId: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id, issueId } = await params;
  const store = await getRequestStore();
  const scan = await store.getScan(user.id, id);
  const issue = await store.getIssue(user.id, issueId);
  if (!scan || !issue || issue.scanId !== id) notFound();
  const pages = await store.listPages(id);
  return <IssueDetail issue={issue} pages={pages} />;
}
