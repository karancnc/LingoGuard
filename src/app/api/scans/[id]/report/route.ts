import { isUser, jsonError, jsonOk, requireUser, serviceError } from "@/lib/api";
import { getRequestStore } from "@/lib/db";
import { generateReportForUser } from "@/lib/services/reports";
import { formatZodError, reportInputSchema } from "@/lib/validations/schemas";

interface Context {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: Context) {
  const user = await requireUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  const parsed = reportInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(formatZodError(parsed.error), 400);
  try {
    const report = await generateReportForUser(user.id, id, parsed.data.format, await getRequestStore());
    return jsonOk({ report }, 201);
  } catch (error) {
    return serviceError(error);
  }
}
