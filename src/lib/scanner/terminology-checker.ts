import type { ExtractedPage, IssueDraft } from "@/lib/domain";
import { primaryLanguage } from "@/lib/languages";
import { isIgnorableText, normalizeText, wordCount } from "@/lib/scanner/text-rules";

export function findTerminologyIssues(input: {
  sourcePages: ExtractedPage[];
  targetPages: ExtractedPage[];
  brandTerms?: string[];
  technicalTerms?: string[];
}): IssueDraft[] {
  const groups = new Map<string, Map<string, { text: string; page: ExtractedPage; selector: string }[]>>();

  for (const source of input.sourcePages) {
    for (const target of input.targetPages) {
      if (target.viewport !== source.viewport) continue;
      if (primaryLanguage(target.language) === primaryLanguage(source.language)) continue;
      for (const sourceElement of source.elements) {
        const sourceText = normalizeText(sourceElement.text);
        if (wordCount(sourceText) < 2 || isIgnorableText(sourceText, input.brandTerms, input.technicalTerms)) continue;
        const targetElement = target.elements.find((element) => element.selector === sourceElement.selector);
        const targetText = normalizeText(targetElement?.text ?? "");
        if (!targetText || targetText.toLowerCase() === sourceText.toLowerCase()) continue;
        const key = `${primaryLanguage(target.language)}|${sourceText.toLowerCase()}`;
        const translations = groups.get(key) ?? new Map<string, { text: string; page: ExtractedPage; selector: string }[]>();
        const bucket = translations.get(targetText.toLowerCase()) ?? [];
        bucket.push({ text: targetText, page: target, selector: targetElement?.selector ?? sourceElement.selector });
        translations.set(targetText.toLowerCase(), bucket);
        groups.set(key, translations);
      }
    }
  }

  const issues: IssueDraft[] = [];
  for (const [key, translations] of groups) {
    if (translations.size < 2) continue;
    const [language, sourceText] = key.split("|");
    const variants = [...translations.values()].map((entries) => entries[0]).filter(Boolean);
    const sample = variants[0];
    if (!sample) continue;
    issues.push({
      category: "terminology_inconsistency",
      severity: "medium",
      language,
      pageUrl: sample.page.url,
      elementSelector: sample.selector,
      sourceText,
      targetText: variants.map((variant) => variant.text).join(" | "),
      title: "The same source text has multiple translations",
      description: "Matching elements use different translations for one source string.",
      evidence: {
        variants: variants.map((variant) => ({ text: variant.text, url: variant.page.url, selector: variant.selector })),
        needsReview: true,
      },
      screenshotKey: sample.page.screenshotKey,
      aiRecommendation: null,
      confidence: 0.66,
    });
  }
  return issues;
}
