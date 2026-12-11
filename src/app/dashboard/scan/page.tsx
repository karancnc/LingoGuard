import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ScanWizard } from "@/components/scan/scan-wizard";
import { getCurrentUser } from "@/lib/auth";
import { getRequestStore } from "@/lib/db";

export const instant = false;

export default async function ScanPage({ searchParams }: { searchParams: Promise<{ projectId?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { projectId } = await searchParams;
  const projects = await (await getRequestStore()).listProjects(user.id);
  return (
    <Suspense fallback={<p>Loading scan setup…</p>}>
      <ScanWizard projects={projects} initialProjectId={projectId} />
    </Suspense>
  );
}
