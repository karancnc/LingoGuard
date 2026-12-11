import { isUser, jsonError, jsonOk, requireUser, serviceError } from "@/lib/api";
import { getRequestStore } from "@/lib/db";
import { updateProjectForUser } from "@/lib/services/projects";

interface Context {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: Context) {
  const user = await requireUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  const project = await (await getRequestStore()).getProject(user.id, id);
  if (!project) return jsonError("Project not found.", 404);
  const scans = (await (await getRequestStore()).listScans(user.id)).filter((scan) => scan.projectId === id);
  return jsonOk({ project, scans });
}

export async function PATCH(request: Request, context: Context) {
  const user = await requireUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  try {
    const project = await updateProjectForUser(user.id, id, await request.json().catch(() => null), await getRequestStore());
    if (!project) return jsonError("Project not found.", 404);
    return jsonOk({ project });
  } catch (error) {
    return serviceError(error);
  }
}

export async function DELETE(_request: Request, context: Context) {
  const user = await requireUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  const deleted = await (await getRequestStore()).deleteProject(user.id, id);
  if (!deleted) return jsonError("Project not found.", 404);
  return jsonOk({ ok: true });
}
