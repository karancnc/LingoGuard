import { describe, expect, it } from "vitest";
import type { ExtractedPage } from "@/lib/domain";
import { findLayoutIssues, overlapRatio } from "@/lib/scanner/layout-checker";
import { findMetadataIssues, findLanguageNavigationIssue } from "@/lib/scanner/metadata-checker";
import { isTextOverflowing } from "@/lib/scanner/overflow-checker";
import { findTranslationIssues } from "@/lib/scanner/translation-checker";

function page(partial: Partial<ExtractedPage>): ExtractedPage {
  return {
    url: "https://example.com/en",
    finalUrl: "https://example.com/en",
    language: "en",
    viewport: "desktop",
    viewportSize: { width: 1440, height: 900 },
    metadata: { title: "Northwind Shop", description: "Quality goods.", htmlLang: "en", canonical: "", hreflangs: [] },
    elements: [],
    links: [],
    buttons: [],
    screenshotKey: null,
    error: null,
    ...partial,
  };
}

const box = { x: 10, y: 10, width: 120, height: 40 };
const visible = { scrollWidth: 100, clientWidth: 120, scrollHeight: 20, clientHeight: 40, overflowX: "visible", overflowY: "visible", intentionallyScrollable: false };

describe("translation checks", () => {
  const source = page({
    elements: [
      { selector: "#add-to-cart", tag: "button", text: "Add to cart", alt: "", placeholder: "", href: null, role: "", rect: box, overflow: visible },
      { selector: "#hero", tag: "h1", text: "Welcome to our store", alt: "", placeholder: "", href: null, role: "", rect: box, overflow: visible },
      { selector: "#sku", tag: "p", text: "SKU-100", alt: "", placeholder: "", href: null, role: "", rect: box, overflow: visible },
    ],
  });

  it("flags an empty translation and leaves a single repeated word alone", () => {
    const target = page({
      url: "https://example.com/de",
      language: "de",
      elements: [
        { selector: "#add-to-cart", tag: "button", text: "", alt: "", placeholder: "", href: null, role: "", rect: box, overflow: visible },
        { selector: "#hero", tag: "h1", text: "Willkommen", alt: "", placeholder: "", href: null, role: "", rect: box, overflow: visible },
        { selector: "#sku", tag: "p", text: "SKU-100", alt: "", placeholder: "", href: null, role: "", rect: box, overflow: visible },
      ],
    });
    const issues = findTranslationIssues({ source, target, brandTerms: ["Northwind"] });
    expect(issues.some((issue) => issue.category === "missing_translation" && issue.targetText === "")).toBe(true);
    expect(issues.some((issue) => issue.sourceText === "SKU-100")).toBe(false);
    expect(issues.some((issue) => issue.category === "untranslated_text" && issue.sourceText === "Willkommen")).toBe(false);
  });

  it("flags a multi-word source phrase that remains on the translated page", () => {
    const target = page({
      url: "https://example.com/fr",
      language: "fr",
      elements: [
        { selector: "#add-to-cart", tag: "button", text: "Ajouter", alt: "", placeholder: "", href: null, role: "", rect: box, overflow: visible },
        { selector: "#hero", tag: "h1", text: "Welcome to our store", alt: "", placeholder: "", href: null, role: "", rect: box, overflow: visible },
      ],
    });
    const issues = findTranslationIssues({ source, target });
    expect(issues.some((issue) => issue.category === "untranslated_text" && issue.sourceText === "Welcome to our store")).toBe(true);
  });
});

describe("overflow and layout", () => {
  it("flags clipped text and ignores intentional scroll containers", () => {
    expect(isTextOverflowing({
      tag: "p",
      role: "",
      text: "これは非常に長い日本語のプロモーション文です",
      overflow: { scrollWidth: 420, clientWidth: 120, scrollHeight: 22, clientHeight: 22, overflowX: "hidden", overflowY: "hidden", intentionallyScrollable: false },
    })).toBe(true);
    expect(isTextOverflowing({
      tag: "div",
      role: "",
      text: "carousel",
      overflow: { scrollWidth: 900, clientWidth: 300, scrollHeight: 40, clientHeight: 40, overflowX: "hidden", overflowY: "visible", intentionallyScrollable: true },
    })).toBe(false);
  });

  it("reports overlap that is new on the translated page", () => {
    const source = page({
      elements: [
        { selector: "#a", tag: "p", text: "One", alt: "", placeholder: "", href: null, role: "", rect: { x: 0, y: 0, width: 100, height: 20 }, overflow: visible },
        { selector: "#b", tag: "p", text: "Two", alt: "", placeholder: "", href: null, role: "", rect: { x: 0, y: 40, width: 100, height: 20 }, overflow: visible },
      ],
    });
    const target = page({
      language: "de",
      elements: [
        { selector: "#a", tag: "p", text: "Eins", alt: "", placeholder: "", href: null, role: "", rect: { x: 0, y: 0, width: 100, height: 20 }, overflow: visible },
        { selector: "#b", tag: "p", text: "Zwei", alt: "", placeholder: "", href: null, role: "", rect: { x: 10, y: 0, width: 100, height: 20 }, overflow: visible },
      ],
    });
    expect(overlapRatio(target.elements[0].rect, target.elements[1].rect)).toBeGreaterThan(0.6);
    expect(findLayoutIssues(source, target).some((issue) => issue.category === "layout_mismatch")).toBe(true);
  });
});

describe("metadata", () => {
  it("reports a missing description and missing language navigation", () => {
    const source = page({});
    const target = page({ language: "de", url: "https://example.com/de", metadata: { title: "Northwind Shop", description: "", htmlLang: "de", canonical: "", hreflangs: [] }, links: [{ href: "/de/", text: "Start", selector: "a" }] });
    expect(findMetadataIssues({ page: target, expectedLanguage: "de", source, websiteName: "Northwind Shop" }).some((issue) => issue.title.includes("description"))).toBe(true);
    expect(findLanguageNavigationIssue(target, ["en", "de", "fr"])?.category).toBe("language_navigation");
  });
});
