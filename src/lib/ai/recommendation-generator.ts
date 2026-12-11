import type { AiFinding } from "@/lib/ai/schemas";

export function formatRecommendation(finding: Pick<AiFinding, "suggestedFix" | "explanation">): string {
  return finding.suggestedFix.trim() || finding.explanation.trim();
}
