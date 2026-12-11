import type { ExtractedElement, ExtractedPage, IssueDraft, OverflowMeasurement } from "@/lib/domain";
import { normalizeText } from "@/lib/scanner/text-rules";

const CLIP = new Set(["hidden", "clip"]);

export function isTextOverflowing(element: Pick<ExtractedElement, "tag" | "role" | "overflow" | "text">): boolean {
  const measurement = element.overflow;
  if (!measurement || measurement.intentionallyScrollable) return false;
  const horizontal = measurement.scrollWidth > measurement.clientWidth + 2;
  const vertical = measurement.scrollHeight > measurement.clientHeight + 2;
  if (!horizontal && !vertical) return false;
  const clips = CLIP.has(measurement.overflowX) || CLIP.has(measurement.overflowY);
  const control = element.tag === "button" || element.tag === "a" || element.role === "button";
  if (!clips && !control) return false;
  if (!control && measurement.clientHeight > 800) return false;
  if (!normalizeText(element.text) && element.tag !== "button") return false;
  return true;
}

export function overflowEvidence(measurement: OverflowMeasurement) {
  return {
    scrollWidth: measurement.scrollWidth,
    clientWidth: measurement.clientWidth,
    scrollHeight: measurement.scrollHeight,
    clientHeight: measurement.clientHeight,
    overflowX: measurement.overflowX,
    overflowY: measurement.overflowY,
  };
}

export function findOverflowIssues(page: ExtractedPage): IssueDraft[] {
  const issues: IssueDraft[] = [];
  for (const element of page.elements) {
    if (!isTextOverflowing(element)) continue;
    const horizontal = element.overflow.scrollWidth > element.overflow.clientWidth + 2;
    issues.push({
      category: "text_overflow",
      severity: element.tag === "button" || element.tag === "a" ? "high" : "medium",
      language: page.language,
      pageUrl: page.url,
      elementSelector: element.selector,
      sourceText: null,
      targetText: normalizeText(element.text),
      title: horizontal ? "Text overflows its container" : "Text is clipped vertically",
      description: "Browser measurements show the element's content is larger than its visible box.",
      evidence: {
        viewport: page.viewport,
        viewportSize: page.viewportSize,
        rect: element.rect,
        ...overflowEvidence(element.overflow),
        targetUrl: page.url,
      },
      screenshotKey: page.screenshotKey,
      aiRecommendation: null,
      confidence: 0.9,
    });
  }
  return issues;
}
