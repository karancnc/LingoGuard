import { isUser, jsonOk, requireUser, serviceError } from "@/lib/api";
import { getRequestStore } from "@/lib/db";
import { createProjectForUser } from "@/lib/services/projects";

export async function GET() {
  const user = await requireUser();
  if (!isUser(user)) return user;
  try {
    const projects = await (await getRequestStore()).listProjects(user.id);
    return jsonOk({ projects });
  } catch (error) {
    return serviceError(error);
  }
}

export async function POST(request: Request) {
  const user = await requireUser();
  if (!isUser(user)) return user;
  try {
    const project = await createProjectForUser(user.id, await request.json().catch(() => null), await getRequestStore());
    return jsonOk({ project }, 201);
  } catch (error) {
    return serviceError(error);
  }
}
