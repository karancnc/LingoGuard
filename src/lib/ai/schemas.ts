import { z } from "zod";
import { ISSUE_CATEGORIES, SEVERITIES, type IssueCategory, type Severity } from "@/lib/domain";

export const aiFindingSchema = z.object({
  category: z.enum(ISSUE_CATEGORIES),
  severity: z.enum(SEVERITIES),
  sourceText: z.string(),
  targetText: z.string(),
  explanation: z.string().min(1).max(800),
  suggestedFix: z.string().min(1).max(800),
  confidence: z.number().min(0).max(1),
});

export const aiResponseSchema = z.object({
  findings: z.array(aiFindingSchema).max(30),
});

export type AiFinding = z.infer<typeof aiFindingSchema>;

export function parseAiResponse(raw: string): AiFinding[] {
  const trimmed = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  let payload: unknown;
  try {
    payload = JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("AI response was not valid JSON.");
    payload = JSON.parse(trimmed.slice(start, end + 1));
  }
  const parsed = aiResponseSchema.safeParse(payload);
  if (!parsed.success) throw new Error("AI response did not match the expected schema.");
  return parsed.data.findings;
}

export function filterAiFindings(findings: AiFinding[], corpus: string[]): AiFinding[] {
  const haystack = corpus.join("\n");
  return findings.filter((finding) => {
    const source = finding.sourceText.trim();
    const target = finding.targetText.trim();
    if (!source && !target) return false;
    if (source && !haystack.includes(source)) return false;
    if (target && !haystack.includes(target)) return false;
    return true;
  });
}

export function reviewSeverity(severity: Severity, confidence: number): { severity: Severity; needsReview: boolean } {
  if (confidence < 0.6) return { severity: "low", needsReview: true };
  return { severity, needsReview: confidence < 0.75 };
}

export function isIssueCategory(value: string): value is IssueCategory {
  return (ISSUE_CATEGORIES as readonly string[]).includes(value);
}
