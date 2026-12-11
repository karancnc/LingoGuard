import { isUser, jsonOk, requireUser } from "@/lib/api";
import { getRequestStore } from "@/lib/db";

export async function GET() {
  const user = await requireUser();
  if (!isUser(user)) return user;
  const [reports, stats] = await Promise.all([
    (await getRequestStore()).listReports(user.id),
    (await getRequestStore()).dashboard(user.id),
  ]);
  return jsonOk({ reports, stats });
}
