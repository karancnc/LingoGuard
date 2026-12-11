import { notFound, redirect } from "next/navigation";
import { ScanResults } from "@/components/scan/scan-results";
import { getCurrentUser } from "@/lib/auth";
import { getRequestStore } from "@/lib/db";

export const instant = false;

export default async function ScanResultPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const store = await getRequestStore();
  const scan = await store.getScan(user.id, id);
  if (!scan) notFound();
  const [issues, pages] = await Promise.all([store.listIssues(user.id, id), store.listPages(id)]);
  return <ScanResults scan={scan} issues={issues} pages={pages} />;
}
