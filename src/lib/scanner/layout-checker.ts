import type { BoundingRect, ExtractedElement, ExtractedPage, IssueDraft } from "@/lib/domain";

function area(rect: BoundingRect): number {
  return Math.max(0, rect.width) * Math.max(0, rect.height);
}

export function overlapRatio(left: BoundingRect, right: BoundingRect): number {
  const width = Math.max(0, Math.min(left.x + left.width, right.x + right.width) - Math.max(left.x, right.x));
  const height = Math.max(0, Math.min(left.y + left.height, right.y + right.height) - Math.max(left.y, right.y));
  const shared = width * height;
  const smallest = Math.min(area(left), area(right));
  if (smallest <= 1) return 0;
  return shared / smallest;
}

function outsideViewport(rect: BoundingRect, viewport: { width: number; height: number }): boolean {
  const centerX = rect.x + rect.width / 2;
  const centerY = rect.y + rect.height / 2;
  return centerX < 0 || centerY < 0 || centerX > viewport.width || centerY > viewport.height + 40;
}

export function findLayoutIssues(source: ExtractedPage, target: ExtractedPage): IssueDraft[] {
  if (source.viewport !== target.viewport) return [];
  const issues: IssueDraft[] = [];
  const sourceBySelector = new Map(source.elements.map((element) => [element.selector, element]));
  const pairs: { source: ExtractedElement; target: ExtractedElement }[] = [];

  for (const element of target.elements) {
    const match = sourceBySelector.get(element.selector);
    if (!match || !match.text.trim() || !element.text.trim()) continue;
    pairs.push({ source: match, target: element });
    const collapsed = (element.rect.width < 1 || element.rect.height < 1) && match.rect.width > 4 && match.rect.height > 4;
    if (collapsed) {
      issues.push(layoutIssue(target, element, "Element collapsed after translation", "The target element has no visible size while the source element does."));
      continue;
    }
    if (!outsideViewport(match.rect, source.viewportSize) && outsideViewport(element.rect, target.viewportSize)) {
      issues.push(layoutIssue(target, element, "Element is outside the viewport", "The translated element sits outside the viewport even though the source element is visible."));
    }
  }

  const limited = pairs.slice(0, 40);
  for (let i = 0; i < limited.length; i += 1) {
    for (let j = i + 1; j < limited.length; j += 1) {
      const sourceOverlap = overlapRatio(limited[i].source.rect, limited[j].source.rect);
      const targetOverlap = overlapRatio(limited[i].target.rect, limited[j].target.rect);
      if (sourceOverlap < 0.15 && targetOverlap > 0.65) {
        issues.push(layoutIssue(target, limited[i].target, "Translated elements overlap", "Two elements that are separate on the source page overlap on the translated page."));
        break;
      }
    }
  }

  return issues;
}

function layoutIssue(page: ExtractedPage, element: ExtractedElement, title: string, description: string): IssueDraft {
  return {
    category: "layout_mismatch",
    severity: "medium",
    language: page.language,
    pageUrl: page.url,
    elementSelector: element.selector,
    sourceText: null,
    targetText: element.text,
    title,
    description,
    evidence: {
      viewport: page.viewport,
      viewportSize: page.viewportSize,
      rect: element.rect,
      targetUrl: page.url,
    },
    screenshotKey: page.screenshotKey,
    aiRecommendation: null,
    confidence: 0.62,
  };
}
