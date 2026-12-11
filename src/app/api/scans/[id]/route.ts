import { isUser, jsonError, jsonOk, requireUser } from "@/lib/api";
import { getRequestStore } from "@/lib/db";

interface Context {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: Context) {
  const user = await requireUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  const store = await getRequestStore();
  const scan = await store.getScan(user.id, id);
  if (!scan) return jsonError("Scan not found.", 404);
  const project = await store.getProject(user.id, scan.projectId);
  const pages = await store.listPages(scan.id);
  return jsonOk({ scan, project, pages });
}
