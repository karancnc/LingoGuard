import { isUser, jsonOk, requireUser, serviceError } from "@/lib/api";
import { getRequestStore } from "@/lib/db";
import { createVisualComparisonForUser, listVisualComparisonsForUser } from "@/lib/services/visual-comparisons";

export async function GET() {
  const user = await requireUser();
  if (!isUser(user)) return user;
  try {
    const comparisons = await listVisualComparisonsForUser(user.id, await getRequestStore());
    return jsonOk({ comparisons });
  } catch (error) {
    return serviceError(error);
  }
}

export async function POST(request: Request) {
  const user = await requireUser();
  if (!isUser(user)) return user;
  try {
    const comparison = await createVisualComparisonForUser(user.id, await request.json().catch(() => null), await getRequestStore());
    return jsonOk({ comparison }, 201);
  } catch (error) {
    return serviceError(error);
  }
}
