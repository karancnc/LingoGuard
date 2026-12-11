import type { ExtractedPage, IssueDraft } from "@/lib/domain";
import { primaryLanguage } from "@/lib/languages";
import { isIgnorableText, sameText, wordCount } from "@/lib/scanner/text-rules";

export function findMetadataIssues(input: {
  page: ExtractedPage;
  expectedLanguage: string;
  source?: ExtractedPage | null;
  brandTerms?: string[];
  websiteName?: string;
}): IssueDraft[] {
  const issues: IssueDraft[] = [];
  const brands = [...(input.brandTerms ?? [])];
  if (input.websiteName) brands.push(input.websiteName);
  const metadata = input.page.metadata;
  const expected = primaryLanguage(input.expectedLanguage);

  if (!metadata.title.trim()) {
    issues.push(metadataIssue(input.page, "high", "Page title is missing", "The document has an empty title.", { field: "title" }));
  }
  if (!metadata.description.trim()) {
    issues.push(metadataIssue(input.page, "medium", "Meta description is missing", "The page does not expose a meta description.", { field: "description" }));
  }
  if (!metadata.htmlLang.trim()) {
    issues.push(metadataIssue(input.page, "high", "HTML language is missing", "The html element has no lang attribute.", { field: "htmlLang" }));
  } else if (expected && primaryLanguage(metadata.htmlLang) !== expected) {
    issues.push(metadataIssue(
      input.page,
      "high",
      "HTML language does not match the configured language",
      `The page is configured as ${expected} but html lang is ${metadata.htmlLang}.`,
      { field: "htmlLang", htmlLang: metadata.htmlLang, expected },
    ));
  }

  if (input.source && metadata.title && input.source.metadata.title && sameText(metadata.title, input.source.metadata.title)) {
    if (wordCount(metadata.title) >= 2 && !isIgnorableText(metadata.title, brands)) {
      issues.push(metadataIssue(input.page, "medium", "Page title looks untranslated", "The target title matches the source title.", {
        field: "title",
        sourceText: input.source.metadata.title,
        targetText: metadata.title,
      }, input.source.metadata.title, metadata.title));
    }
  }

  return issues;
}

export function findLanguageNavigationIssue(page: ExtractedPage, configuredLanguages: string[]): IssueDraft | null {
  const current = primaryLanguage(page.language);
  const others = configuredLanguages.map(primaryLanguage).filter((language) => language && language !== current);
  if (others.length === 0) return null;
  const hreflangs = new Set(page.metadata.hreflangs.map((item) => primaryLanguage(item.lang)));
  const hrefs = page.links.map((link) => link.href.toLowerCase());
  const covered = others.filter((language) => {
    if (hreflangs.has(language)) return true;
    return hrefs.some((href) => href.includes(`/${language}/`) || href.includes(`/${language}?`) || href.includes(`lang=${language}`));
  });
  if (covered.length > 0) return null;
  return {
    category: "language_navigation",
    severity: "medium",
    language: current,
    pageUrl: page.url,
    elementSelector: null,
    sourceText: null,
    targetText: null,
    title: "Language navigation is missing",
    description: "The page does not link to the other configured languages and has no matching hreflang entries.",
    evidence: {
      viewport: page.viewport,
      expectedLanguages: others,
      hreflangs: page.metadata.hreflangs,
      targetUrl: page.url,
    },
    screenshotKey: page.screenshotKey,
    aiRecommendation: null,
    confidence: 0.74,
  };
}

function metadataIssue(
  page: ExtractedPage,
  severity: IssueDraft["severity"],
  title: string,
  description: string,
  evidence: Record<string, unknown>,
  sourceText: string | null = null,
  targetText: string | null = null,
): IssueDraft {
  return {
    category: "missing_metadata",
    severity,
    language: page.language,
    pageUrl: page.url,
    elementSelector: null,
    sourceText,
    targetText,
    title,
    description,
    evidence: { viewport: page.viewport, targetUrl: page.url, ...evidence },
    screenshotKey: page.screenshotKey,
    aiRecommendation: null,
    confidence: 0.9,
  };
}
