import { describe, expect, it } from "vitest";
import { isPrivateIp, validateScanUrl } from "@/lib/security/url-guard";
import { dedupeUrls, discoverUrls, matchesExclude, normalizeUrl, parseSitemap } from "@/lib/scanner/page-discovery";
import { detectLanguage } from "@/lib/scanner/language-detector";
import { mapBetweenBases, mapUrlToLanguage } from "@/lib/scanner/url-mapping";
import { resolveStoredFile } from "@/lib/scanner/screenshot-manager";

const publicLookup = async () => [{ address: "93.184.216.34", family: 4 }];
const privateLookup = async () => [{ address: "10.1.2.3", family: 4 }];

describe("URL validation", () => {
  it("blocks localhost, private networks, and metadata addresses", async () => {
    await expect(validateScanUrl("http://127.0.0.1/admin")).rejects.toThrow(/private|Local/i);
    await expect(validateScanUrl("http://169.254.169.254/latest/meta-data")).rejects.toThrow(/private|Local/i);
    await expect(validateScanUrl("https://intranet.example", { lookup: privateLookup })).rejects.toThrow(/private/i);
    await expect(validateScanUrl("file:///etc/passwd")).rejects.toThrow(/http/i);
    await expect(validateScanUrl("http://127.0.0.1:4010/en/", { allowLocalhost: true })).resolves.toBeInstanceOf(URL);
  });

  it("allows a public DNS result", async () => {
    const url = await validateScanUrl("https://example.com/en", { lookup: publicLookup });
    expect(url.hostname).toBe("example.com");
  });

  it("classifies private IP ranges", () => {
    expect(isPrivateIp("8.8.8.8")).toBe(false);
    expect(isPrivateIp("192.168.0.12")).toBe(true);
    expect(isPrivateIp("172.16.4.1")).toBe(true);
    expect(isPrivateIp("::1")).toBe(true);
    expect(isPrivateIp("fd00:ec2::254")).toBe(true);
  });
});

describe("sitemap parsing and discovery", () => {
  it("reads page URLs and removes duplicates", () => {
    const xml = `<?xml version="1.0"?><urlset><url><loc>https://example.com/en/</loc></url><url><loc>https://example.com/en/about</loc></url></urlset>`;
    expect(parseSitemap(xml).pageUrls).toEqual(["https://example.com/en/", "https://example.com/en/about"]);
    expect(parseSitemap("<sitemapindex><sitemap><loc>https://example.com/a.xml</loc></sitemap></sitemapindex>").sitemapUrls).toHaveLength(1);
    expect(dedupeUrls(["https://example.com/en/", "https://example.com/en"])).toHaveLength(1);
    expect(normalizeUrl("https://example.com/en/#hero")).toBe("https://example.com/en");
  });

  it("crawls only the same site and honors exclusions", async () => {
    const pages: Record<string, string> = {
      "https://example.com/en": `<a href="/en/about">About</a><a href="https://other.test/nope">Out</a><a href="/logout">Exit</a>`,
      "https://example.com/en/about": `<a href="/en">Home</a>`,
      "https://example.com/logout": `<p>bye</p>`,
    };
    const urls = await discoverUrls({
      mode: "crawl",
      startUrl: "https://example.com/en",
      maxPages: 10,
      excludePatterns: ["/logout"],
      fetchText: async (url) => pages[url] ?? "",
    });
    expect(urls).toContain("https://example.com/en");
    expect(urls).toContain("https://example.com/en/about");
    expect(urls.some((url) => url.includes("other.test"))).toBe(false);
    expect(urls.some((url) => url.includes("logout"))).toBe(false);
    expect(matchesExclude("https://example.com/cart", ["*/cart"])).toBe(true);
  });
});

describe("language detection and URL mapping", () => {
  it("prefers the configured language over the page and URL", () => {
    const detected = detectLanguage({ configuredLanguage: "de-DE", htmlLang: "en", url: "https://example.com/fr/home" });
    expect(detected).toEqual({ language: "de", source: "configured" });
    expect(detectLanguage({ htmlLang: "fr-FR" }).language).toBe("fr");
    expect(detectLanguage({ url: "https://example.com/ja/pricing" }).source).toBe("url");
  });

  it("maps paths, subdomains, and separate domains", () => {
    expect(mapBetweenBases("https://example.com/en/products", "https://example.com/en", "https://example.com/de")).toBe("https://example.com/de/products");
    expect(mapBetweenBases("https://example.com/products", "https://example.com", "https://shop.de")).toBe("https://shop.de/products");
    expect(mapUrlToLanguage("https://example.com/en/products", "en", "ja", { urlStrategy: "custom", languageBases: { ja: "https://ja.example.com" } }, "https://example.com/en")).toBe("https://ja.example.com/products");
  });
});

describe("stored file paths", () => {
  it("rejects traversal", () => {
    expect(resolveStoredFile("D:/data/screenshots", "../secret.png")).toBeNull();
    expect(resolveStoredFile("D:/data/screenshots", "user/scan/file.png")).toContain("file.png");
  });
});
