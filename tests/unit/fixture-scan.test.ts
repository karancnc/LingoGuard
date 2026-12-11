import { describe, expect, it } from "vitest";
import { runScanPipeline } from "@/lib/scanner/scan-pipeline";
import { startFixtureSite } from "../helpers/fixture-server";

describe("local fixture website", () => {
  it("finds missing translations, untranslated text, and overflow", async () => {
    const site = await startFixtureSite();
    try {
      const result = await runScanPipeline({
        userId: "fixture-user",
        scanId: "fixture-scan",
        sourceLanguage: "en",
        targetLanguages: ["de", "fr", "ja"],
        languageBases: {
          en: `${site.url}/en/`,
          de: `${site.url}/de/`,
          fr: `${site.url}/fr/`,
          ja: `${site.url}/ja/`,
        },
        sourceBase: `${site.url}/en/`,
        discoveryMode: "manual",
        sitemapUrl: "",
        manualUrls: [`${site.url}/en/`],
        excludePatterns: [],
        maxPages: 5,
        viewports: ["desktop"],
        brandTerms: ["Northwind", "Northwind Shop"],
        technicalTerms: [],
        websiteName: "Northwind Shop",
        allowLocalhost: true,
      }, {
        saveScreenshot: async (key) => key,
      });
      const categories = result.issues.map((issue) => `${issue.language}:${issue.category}`);
      expect(categories).toContain("de:missing_translation");
      expect(categories).toContain("fr:untranslated_text");
      expect(categories).toContain("ja:text_overflow");
      expect(result.issues.some((issue) => issue.category === "broken_link")).toBe(true);
      const emptyButton = result.issues.find((issue) => issue.category === "missing_translation" && issue.elementSelector === "#add-to-cart");
      expect(emptyButton?.sourceText).toBe("Add to cart");
      expect(emptyButton?.targetText).toBe("");
    } finally {
      await site.close();
    }
  });
});
