"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Project, Scan } from "@/lib/domain";
import { formatDate, languageLabel, titleCaseStatus } from "@/lib/format";

export function ProjectDetail({ project, scans }: { project: Project; scans: Scan[] }) {
  const router = useRouter();
  const latest = scans[0];

  async function remove() {
    const response = await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Could not delete the project.");
      return;
    }
    toast.success("Project deleted.");
    router.push("/dashboard/projects");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-4xl">{project.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{project.websiteName || project.baseUrl}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild><Link href={`/dashboard/scan?projectId=${project.id}`}>Start scan</Link></Button>
          <Button variant="outline" asChild><Link href={`/dashboard/projects/${project.id}/edit`}>Edit</Link></Button>
          <ConfirmDialog title="Delete this project?" description="Scans, issues, and reports for this project will be removed." confirmLabel="Delete project" destructive onConfirm={remove} trigger={<Button variant="destructive">Delete</Button>} />
        </div>
      </div>
      <div className="grid gap-3 rounded-2xl border border-border bg-white p-5 text-sm md:grid-cols-2">
        <p>Base URL: {project.baseUrl}</p>
        <p>Source: {languageLabel(project.sourceLanguage)}</p>
        <p>Targets: {project.targetLanguages.map(languageLabel).join(", ")}</p>
        <p>Sitemap: {project.sitemapUrl || "Not set"}</p>
        <p>Created: {formatDate(project.createdAt)}</p>
        <p>Latest scan: {latest ? titleCaseStatus(latest.status) : "Not scanned"}</p>
      </div>
      <div>
        <h2 className="text-lg font-semibold">Language URLs</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {Object.entries(project.settings.languageBases).map(([language, url]) => <li key={language}><Badge>{language}</Badge> <span className="ml-2 break-all">{url}</span></li>)}
          {Object.keys(project.settings.languageBases).length === 0 ? <li className="text-muted-foreground">No custom URLs yet. A scan will suggest path prefixes from the base URL.</li> : null}
        </ul>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-muted-foreground"><tr><th className="py-2">Scan</th><th>Status</th><th>Issues</th><th>Score</th><th>Created</th></tr></thead>
          <tbody>
            {scans.map((scan) => (
              <tr key={scan.id} className="border-t border-border">
                <td className="py-3"><Link className="font-medium" href={`/dashboard/scans/${scan.id}`}>{scan.id.slice(0, 8)}</Link></td>
                <td><Badge tone={scan.status}>{titleCaseStatus(scan.status)}</Badge></td>
                <td>{scan.totalIssues}</td>
                <td>{scan.qualityScore ?? "—"}</td>
                <td>{formatDate(scan.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {scans.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">This project has not been scanned.</p> : null}
      </div>
    </div>
  );
}
