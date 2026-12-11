import { redirect } from "next/navigation";
import { VisualComparisonForm } from "@/components/visual/visual-comparison-form";
import { getCurrentUser } from "@/lib/auth";
import { getRequestStore } from "@/lib/db";

export const instant = false;

export default async function VisualComparisonPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const comparisons = await (await getRequestStore()).listVisualComparisons(user.id);
  return <VisualComparisonForm comparisons={comparisons} />;
}
