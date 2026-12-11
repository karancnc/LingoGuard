import { notFound, redirect } from "next/navigation";
import { ProjectDetail } from "@/components/projects/project-detail";
import { getCurrentUser } from "@/lib/auth";
import { getRequestStore } from "@/lib/db";

export const instant = false;

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const store = await getRequestStore();
  const project = await store.getProject(user.id, id);
  if (!project) notFound();
  const scans = (await store.listScans(user.id)).filter((scan) => scan.projectId === id);
  return <ProjectDetail project={project} scans={scans} />;
}
