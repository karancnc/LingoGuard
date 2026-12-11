import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth";
import { getRequestStore } from "@/lib/db";
import { formatDate, languageLabel } from "@/lib/format";
import { redirect } from "next/navigation";

export const instant = false;

export default async function ProjectsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const projects = await (await getRequestStore()).listProjects(user.id);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-4xl">Projects</h1>
        <Button asChild><Link href="/dashboard/projects/new">Create project</Link></Button>
      </div>
      {projects.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No projects yet. Add a website and its language URLs.</CardContent></Card>
      ) : (
        <div className="grid gap-3">
          {projects.map((project) => (
            <Link key={project.id} href={`/dashboard/projects/${project.id}`} className="rounded-2xl border border-border bg-white p-5 hover:border-accent">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{project.name}</h2>
                  <p className="text-sm text-muted-foreground">{project.websiteName || project.baseUrl}</p>
                </div>
                <Badge>{languageLabel(project.sourceLanguage)}</Badge>
              </div>
              <p className="mt-3 text-sm">{project.targetLanguages.map(languageLabel).join(", ")}</p>
              <p className="mt-2 text-xs text-muted-foreground">Created {formatDate(project.createdAt)}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
