import type { ExtractedPage, IssueDraft } from "@/lib/domain";

export interface LinkCheckResult {
  href: string;
  status: number | null;
  error?: string;
}

export function findStaticLinkIssues(page: ExtractedPage): IssueDraft[] {
  const issues: IssueDraft[] = [];
  for (const link of page.links) {
    const href = link.href.trim();
    const lower = href.toLowerCase();
    if (!href || lower.startsWith("javascript:") || href === "#") {
      issues.push(linkIssue(page, link.selector, href, "Link has no usable destination", "The anchor does not point at an http or https document."));
    }
  }
  for (const button of page.buttons) {
    if (button.type === "submit" && !button.associatedWithForm) {
      issues.push({
        category: "broken_link",
        severity: "medium",
        language: page.language,
        pageUrl: page.url,
        elementSelector: button.selector,
        sourceText: null,
        targetText: button.text,
        title: "Submit button is not connected to a form",
        description: "The button submits a form, but no associated form was found. It was not clicked.",
        evidence: { viewport: page.viewport, targetUrl: page.url, buttonType: button.type },
        screenshotKey: page.screenshotKey,
        aiRecommendation: null,
        confidence: 0.7,
      });
    }
  }
  return issues;
}

export function issuesFromLinkStatuses(page: ExtractedPage, results: LinkCheckResult[]): IssueDraft[] {
  return results
    .filter((result) => result.status === null || result.status >= 400)
    .map((result) => linkIssue(
      page,
      page.links.find((link) => link.href === result.href)?.selector ?? null,
      result.href,
      result.status ? `Link returned HTTP ${result.status}` : "Link could not be opened",
      result.error ?? "The destination did not return a successful response.",
    ));
}

function linkIssue(page: ExtractedPage, selector: string | null, href: string, title: string, description: string): IssueDraft {
  return {
    category: "broken_link",
    severity: "high",
    language: page.language,
    pageUrl: page.url,
    elementSelector: selector,
    sourceText: null,
    targetText: href,
    title,
    description,
    evidence: { viewport: page.viewport, href, targetUrl: page.url },
    screenshotKey: page.screenshotKey,
    aiRecommendation: null,
    confidence: 0.84,
  };
}
