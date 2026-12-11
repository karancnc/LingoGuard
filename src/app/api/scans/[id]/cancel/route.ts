import { isUser, jsonError, jsonOk, requireUser, serviceError } from "@/lib/api";
import { getRequestStore } from "@/lib/db";
import { cancelScanForUser } from "@/lib/services/issues";

interface Context {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: Context) {
  const user = await requireUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  try {
    const scan = await cancelScanForUser(user.id, id, await getRequestStore());
    if (!scan) return jsonError("Scan not found.", 404);
    return jsonOk({ scan });
  } catch (error) {
    return serviceError(error);
  }
}
