import "server-only";
import { buildAnalysisPrompt, LOCALIZATION_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { completeJson } from "@/lib/ai/provider";
import { formatRecommendation } from "@/lib/ai/recommendation-generator";
import { filterAiFindings, parseAiResponse, reviewSeverity } from "@/lib/ai/schemas";
import type { ExtractedPage, IssueDraft } from "@/lib/domain";
import { logError } from "@/lib/security/redact";
import { normalizeText } from "@/lib/scanner/text-rules";

export async function enrichIssues(issues: IssueDraft[], pages: ExtractedPage[]): Promise<IssueDraft[]> {
  const corpus = pages.flatMap((page) => [
    page.metadata.title,
    page.metadata.description,
    ...page.elements.map((element) => element.text || element.alt || element.placeholder),
  ].map((value) => normalizeText(value)).filter(Boolean));

  const pairs = pages.slice(0, 8).flatMap((page) => page.elements.slice(0, 12).map((element) => ({
    url: page.url,
    language: page.language,
    selector: element.selector,
    text: normalizeText(element.text || element.alt || element.placeholder),
  }))).filter((item) => item.text).slice(0, 40);

  const existing = issues.slice(0, 40).map((issue) => ({
    category: issue.category,
    severity: issue.severity,
    language: issue.language,
    selector: issue.elementSelector,
    sourceText: issue.sourceText,
    targetText: issue.targetText,
    title: issue.title,
  }));

  try {
    const raw = await completeJson([
      { role: "system", content: LOCALIZATION_SYSTEM_PROMPT },
      { role: "user", content: buildAnalysisPrompt({ extractedText: pairs, deterministicFindings: existing }) },
    ]);
    if (!raw) return issues;
    const findings = filterAiFindings(parseAiResponse(raw), corpus);
    return mergeFindings(issues, findings, pages);
  } catch (error) {
    logError("AI analysis was skipped", error);
    return issues;
  }
}

function mergeFindings(issues: IssueDraft[], findings: ReturnType<typeof filterAiFindings>, pages: ExtractedPage[]): IssueDraft[] {
  const next = issues.map((issue) => ({ ...issue }));
  for (const finding of findings) {
    const { severity, needsReview } = reviewSeverity(finding.severity, finding.confidence);
    const match = next.find((issue) => issue.category === finding.category
      && (issue.sourceText ?? "") === finding.sourceText
      && (issue.targetText ?? "") === finding.targetText);
    if (match) {
      match.description = finding.explanation;
      match.aiRecommendation = formatRecommendation(finding);
      match.confidence = finding.confidence;
      match.evidence = { ...match.evidence, needsReview, aiExplanation: finding.explanation };
      continue;
    }
    const owner = pages.find((page) => pageContains(page, finding.targetText) || pageContains(page, finding.sourceText));
    if (!owner) continue;
    next.push({
      category: finding.category,
      severity,
      language: owner.language,
      pageUrl: owner.url,
      elementSelector: owner.elements.find((element) => element.text.includes(finding.targetText) || element.text.includes(finding.sourceText))?.selector ?? null,
      sourceText: finding.sourceText || null,
      targetText: finding.targetText || null,
      title: finding.explanation.slice(0, 120),
      description: finding.explanation,
      evidence: {
        needsReview: true,
        aiOnly: true,
        sourceText: finding.sourceText,
        targetText: finding.targetText,
        targetUrl: owner.url,
        sourceScreenshot: null,
        targetScreenshot: owner.screenshotKey,
      },
      screenshotKey: owner.screenshotKey,
      aiRecommendation: formatRecommendation(finding),
      confidence: finding.confidence,
    });
  }
  return next;
}

function pageContains(page: ExtractedPage, text: string): boolean {
  const needle = text.trim();
  if (!needle) return false;
  return page.metadata.title.includes(needle)
    || page.metadata.description.includes(needle)
    || page.elements.some((element) => element.text.includes(needle) || element.alt.includes(needle) || element.placeholder.includes(needle));
}
