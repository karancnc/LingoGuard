import Link from "next/link";
import { SimpleBarChart } from "@/components/dashboard/charts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getRequestStore } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { categoryLabel, formatDate, languageLabel, titleCaseStatus } from "@/lib/format";
import { redirect } from "next/navigation";

export const instant = false;

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const stats = await (await getRequestStore()).dashboard(user.id);
  const cards = [
    ["Projects", stats.projectCount],
    ["Pages scanned", stats.pagesScanned],
    ["Issues", stats.issueCount],
    ["Critical", stats.criticalCount],
    ["Warnings", stats.warningCount],
    ["Quality score", stats.qualityScore ?? "—"],
  ];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-4xl">Overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">Figures come from your saved scans.</p>
        </div>
        <Button asChild><Link href="/dashboard/scan">New scan</Link></Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(([label, value]) => (
          <Card key={String(label)}><CardContent><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-semibold">{value}</p></CardContent></Card>
        ))}
      </div>
      {stats.recentScans.length === 0 ? (
        <Card><CardContent className="py-10 text-center"><p className="font-medium">No scans yet</p><p className="mt-1 text-sm text-muted-foreground">Create a project and run a browser scan to fill this dashboard.</p><Button className="mt-4" asChild><Link href="/dashboard/projects/new">Create a project</Link></Button></CardContent></Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Scan activity</CardTitle></CardHeader>
            <CardContent><SimpleBarChart data={stats.activity} x="date" y="scans" label="scans" /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Issues by language</CardTitle></CardHeader>
            <CardContent><SimpleBarChart data={stats.issuesByLanguage.map((item) => ({ language: languageLabel(item.language), count: item.count }))} x="language" y="count" label="issues" /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Issues by category</CardTitle></CardHeader>
            <CardContent><SimpleBarChart data={stats.issuesByCategory.map((item) => ({ category: categoryLabel(item.category), count: item.count }))} x="category" y="count" label="issues" /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Recent scans</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="text-muted-foreground"><tr><th className="py-2">Project</th><th>Status</th><th>Issues</th><th>Started</th></tr></thead>
                <tbody>
                  {stats.recentScans.map((scan) => (
                    <tr key={scan.id} className="border-t border-border">
                      <td className="py-3"><Link className="font-medium" href={`/dashboard/scans/${scan.id}`}>{scan.projectName}</Link></td>
                      <td><Badge tone={scan.status}>{titleCaseStatus(scan.status)}</Badge></td>
                      <td>{scan.totalIssues}</td>
                      <td>{formatDate(scan.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
