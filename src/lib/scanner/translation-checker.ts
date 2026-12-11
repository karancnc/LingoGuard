import type { ExtractedElement, ExtractedPage, IssueDraft } from "@/lib/domain";
import { primaryLanguage } from "@/lib/languages";
import { isIgnorableText, looksLikeEnglishPhrase, normalizeText, sameText, wordCount } from "@/lib/scanner/text-rules";

function elementText(element: ExtractedElement): string {
  return normalizeText(element.text || element.placeholder || element.alt);
}

function matchElement(source: ExtractedElement, targetElements: ExtractedElement[], used: Set<number>): number {
  const exact = targetElements.findIndex((element, index) => !used.has(index) && element.selector === source.selector);
  if (exact >= 0) return exact;
  return targetElements.findIndex((element, index) => !used.has(index) && element.tag === source.tag && element.role === source.role && elementText(element) === elementText(source));
}

export function findTranslationIssues(input: {
  source: ExtractedPage;
  target: ExtractedPage;
  brandTerms?: string[];
  technicalTerms?: string[];
  websiteName?: string;
}): IssueDraft[] {
  const brands = [...(input.brandTerms ?? [])];
  if (input.websiteName) brands.push(input.websiteName);
  const technical = input.technicalTerms ?? [];
  const issues: IssueDraft[] = [];
  const used = new Set<number>();
  const sourceLang = primaryLanguage(input.source.language);
  const targetLang = primaryLanguage(input.target.language);

  for (const sourceElement of input.source.elements) {
    const sourceText = elementText(sourceElement);
    if (!sourceText || isIgnorableText(sourceText, brands, technical)) continue;
    const matchIndex = matchElement(sourceElement, input.target.elements, used);
    if (matchIndex >= 0) used.add(matchIndex);
    const targetElement = matchIndex >= 0 ? input.target.elements[matchIndex] : undefined;
    const targetText = targetElement ? elementText(targetElement) : "";
    const selector = targetElement?.selector ?? sourceElement.selector;
    const control = sourceElement.tag === "button" || sourceElement.tag === "a" || sourceElement.role === "button";

    if (!targetElement) {
      if (!sourceElement.selector.startsWith("#")) continue;
      issues.push({
        category: "missing_translation",
        severity: control ? "high" : "medium",
        language: targetLang,
        pageUrl: input.target.url,
        elementSelector: selector,
        sourceText,
        targetText: null,
        title: "Translated element is missing",
        description: "A visible source-language element has no matching element on the target page.",
        evidence: {
          sourceUrl: input.source.url,
          targetUrl: input.target.url,
          viewport: input.target.viewport,
          tag: sourceElement.tag,
          sourceScreenshot: input.source.screenshotKey,
          targetScreenshot: input.target.screenshotKey,
        },
        screenshotKey: input.target.screenshotKey,
        aiRecommendation: null,
        confidence: 0.7,
      });
      continue;
    }

    if (!targetText) {
      issues.push({
        category: "missing_translation",
        severity: "high",
        language: targetLang,
        pageUrl: input.target.url,
        elementSelector: selector,
        sourceText,
        targetText: "",
        title: "Translation is empty",
        description: "The matching target element has no visible text.",
        evidence: {
          sourceUrl: input.source.url,
          targetUrl: input.target.url,
          viewport: input.target.viewport,
          tag: targetElement.tag,
          sourceScreenshot: input.source.screenshotKey,
          targetScreenshot: input.target.screenshotKey,
        },
        screenshotKey: input.target.screenshotKey,
        aiRecommendation: null,
        confidence: 0.92,
      });
      continue;
    }

    if (sourceLang !== targetLang && sameText(sourceText, targetText) && wordCount(sourceText) >= 2 && !isIgnorableText(sourceText, brands, technical)) {
      issues.push({
        category: "untranslated_text",
        severity: control ? "high" : "medium",
        language: targetLang,
        pageUrl: input.target.url,
        elementSelector: selector,
        sourceText,
        targetText,
        title: "Source text remains on the translated page",
        description: "The target element repeats a multi-word source-language string.",
        evidence: {
          sourceUrl: input.source.url,
          targetUrl: input.target.url,
          viewport: input.target.viewport,
          tag: targetElement.tag,
          sourceScreenshot: input.source.screenshotKey,
          targetScreenshot: input.target.screenshotKey,
        },
        screenshotKey: input.target.screenshotKey,
        aiRecommendation: null,
        confidence: 0.86,
      });
    }
  }

  if (targetLang && targetLang !== "en") {
    for (const element of input.target.elements) {
      const text = elementText(element);
      if (!looksLikeEnglishPhrase(text) || isIgnorableText(text, brands, technical)) continue;
      const already = issues.some((issue) => issue.elementSelector === element.selector && issue.pageUrl === input.target.url && (issue.category === "untranslated_text" || issue.category === "missing_translation"));
      if (already) continue;
      const inSource = input.source.elements.some((sourceElement) => sameText(elementText(sourceElement), text));
      issues.push({
        category: "untranslated_text",
        severity: "low",
        language: targetLang,
        pageUrl: input.target.url,
        elementSelector: element.selector,
        sourceText: inSource ? text : null,
        targetText: text,
        title: "Possible English phrase on a translated page",
        description: "The extracted text contains several common English words. Review it before treating it as a defect.",
        evidence: {
          sourceUrl: input.source.url,
          targetUrl: input.target.url,
          viewport: input.target.viewport,
          needsReview: true,
        },
        screenshotKey: input.target.screenshotKey,
        aiRecommendation: null,
        confidence: 0.45,
      });
    }
  }

  return issues;
}
