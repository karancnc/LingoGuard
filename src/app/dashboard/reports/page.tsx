import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getRequestStore } from "@/lib/db";
import { formatDate } from "@/lib/format";

export const instant = false;

export default async function ReportsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const reports = await (await getRequestStore()).listReports(user.id);
  return (
    <div className="space-y-6">
      <h1 className="font-serif text-4xl">Reports</h1>
      <p className="text-sm text-muted-foreground">Generate a CSV or PDF from a finished scan. Downloads stay private to your account.</p>
      {reports.length === 0 ? <p className="rounded-2xl border border-border bg-white p-8 text-sm text-muted-foreground">No reports yet. Open a completed scan and export CSV or PDF.</p> : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-muted-foreground"><tr><th className="px-4 py-3">Project</th><th>Format</th><th>Created</th><th></th></tr></thead>
            <tbody>
              {reports.map((report) => (
                <tr key={report.id} className="border-t border-border">
                  <td className="px-4 py-3">{report.projectName}</td>
                  <td className="uppercase">{report.format}</td>
                  <td>{formatDate(report.createdAt)}</td>
                  <td><Link className="font-medium text-accent" href={`/api/reports/${report.id}`}>Download</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
