import { notFound, redirect } from "next/navigation";
import { ProjectForm } from "@/components/projects/project-form";
import { getCurrentUser } from "@/lib/auth";
import { getRequestStore } from "@/lib/db";

export const instant = false;

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const project = await (await getRequestStore()).getProject(user.id, id);
  if (!project) notFound();
  return (
    <div className="space-y-6">
      <h1 className="font-serif text-4xl">Edit project</h1>
      <ProjectForm project={project} />
    </div>
  );
}
