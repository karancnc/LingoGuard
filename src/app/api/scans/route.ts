import { isUser, jsonOk, requireUser, serviceError } from "@/lib/api";
import { getRequestStore } from "@/lib/db";
import { createScanForUser } from "@/lib/services/projects";

export async function GET() {
  const user = await requireUser();
  if (!isUser(user)) return user;
  const scans = await (await getRequestStore()).listScans(user.id);
  return jsonOk({ scans });
}

export async function POST(request: Request) {
  const user = await requireUser();
  if (!isUser(user)) return user;
  try {
    const scan = await createScanForUser(user.id, await request.json().catch(() => null), await getRequestStore());
    return jsonOk({ scan }, 201);
  } catch (error) {
    return serviceError(error);
  }
}
