import { isUser, jsonError, jsonOk, requireUser, serviceError } from "@/lib/api";
import { getRequestStore } from "@/lib/db";
import { updateIssueForUser } from "@/lib/services/issues";

interface Context {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: Context) {
  const user = await requireUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  const issue = await (await getRequestStore()).getIssue(user.id, id);
  if (!issue) return jsonError("Issue not found.", 404);
  return jsonOk({ issue });
}

export async function PATCH(request: Request, context: Context) {
  const user = await requireUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  try {
    const issue = await updateIssueForUser(user.id, id, await request.json().catch(() => null), await getRequestStore());
    if (!issue) return jsonError("Issue not found.", 404);
    return jsonOk({ issue });
  } catch (error) {
    return serviceError(error);
  }
}
