import { isUser, jsonError, requireUser } from "@/lib/api";
import { getRequestStore } from "@/lib/db";
import { readLocalFile, reportRoot, resolveStoredFile } from "@/lib/scanner/screenshot-manager";
import { downloadStoredObject } from "@/lib/storage";

interface Context {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: Context) {
  const user = await requireUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  const report = await (await getRequestStore()).getReport(user.id, id);
  if (!report) return jsonError("Report not found.", 404);
  if (!report.fileUrl.startsWith(`${user.id}/`) || !resolveStoredFile(reportRoot(), report.fileUrl)) {
    return jsonError("Report file is unavailable.", 404);
  }
  const bytes = (await readLocalFile(reportRoot(), report.fileUrl)) ?? (await downloadStoredObject(report.fileUrl));
  if (!bytes) return jsonError("Report file is unavailable.", 404);
  const type = report.format === "csv" ? "text/csv; charset=utf-8" : "application/pdf";
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": type,
      "content-disposition": `attachment; filename="lingoguard-${report.id}.${report.format}"`,
      "cache-control": "private, no-store",
    },
  });
}

export async function HEAD(request: Request, context: Context) {
  const response = await GET(request, context);
  return new Response(null, { status: response.status, headers: response.headers });
}
