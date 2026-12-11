import { viewportSize } from "@/lib/constants";
import type { DiscoveryMode, ExtractedPage, IssueDraft, ViewportName } from "@/lib/domain";
import { dedupeIssues } from "@/lib/scanner/issue-utils";
import { findLayoutIssues } from "@/lib/scanner/layout-checker";
import { findStaticLinkIssues, issuesFromLinkStatuses, type LinkCheckResult } from "@/lib/scanner/link-checker";
import { findLanguageNavigationIssue, findMetadataIssues } from "@/lib/scanner/metadata-checker";
import { findOverflowIssues } from "@/lib/scanner/overflow-checker";
import { discoverUrls, sameSite } from "@/lib/scanner/page-discovery";
import { safeFetch } from "@/lib/scanner/safe-fetch";
import { saveLocalFile, screenshotKey, screenshotRoot } from "@/lib/scanner/screenshot-manager";
import { findTerminologyIssues } from "@/lib/scanner/terminology-checker";
import { extractPage } from "@/lib/scanner/text-extractor";
import { findTranslationIssues } from "@/lib/scanner/translation-checker";
import { mapUrlToLanguage } from "@/lib/scanner/url-mapping";
import { guardContext, launchBrowser } from "@/lib/scanner/browser";
import { validateScanUrl, type DnsLookup } from "@/lib/security/url-guard";

export interface PipelineConfig {
  userId: string;
  scanId: string;
  sourceLanguage: string;
  targetLanguages: string[];
  languageBases: Record<string, string>;
  sourceBase: string;
  discoveryMode: DiscoveryMode;
  sitemapUrl: string;
  manualUrls: string[];
  excludePatterns: string[];
  maxPages: number;
  viewports: ViewportName[];
  fluidWidth?: number;
  brandTerms: string[];
  technicalTerms: string[];
  websiteName: string;
  allowLocalhost: boolean;
  lookup?: DnsLookup;
}

export interface PipelineResult {
  issues: IssueDraft[];
  pages: ExtractedPage[];
}

interface Visit {
  group: string;
  role: "source" | "target";
  page: ExtractedPage;
}

export async function runScanPipeline(
  config: PipelineConfig,
  deps: {
    saveScreenshot?: (key: string, bytes: Buffer) => Promise<string>;
    shouldCancel?: () => Promise<boolean>;
    onDiscovered?: (total: number) => Promise<void>;
    onProgress?: (completed: number, total: number) => Promise<void>;
  } = {},
): Promise<PipelineResult> {
  const started = Date.now();
  const timeoutMs = Number(process.env.SCAN_TIMEOUT_MS ?? 300_000);
  const saveScreenshot = deps.saveScreenshot ?? ((key: string, bytes: Buffer) => saveLocalFile(screenshotRoot(), key, bytes));
  const guard = { allowLocalhost: config.allowLocalhost, lookup: config.lookup };
  await validateScanUrl(config.sourceBase, guard);

  const sourceUrls = await discoverUrls({
    mode: config.discoveryMode,
    startUrl: config.sourceBase,
    sitemapUrl: config.sitemapUrl || undefined,
    manualUrls: config.manualUrls,
    excludePatterns: config.excludePatterns,
    maxPages: config.maxPages,
    fetchText: async (url) => {
      const response = await safeFetch(url, { ...guard, timeoutMs: 15_000 });
      if (response.status >= 400) throw new Error(`Discovery fetch returned HTTP ${response.status}.`);
      return response.text;
    },
  });
  if (sourceUrls.length === 0) throw new Error("No pages were discovered for this scan.");

  const targets = config.targetLanguages.map((language) => ({
    language,
    sample: mapUrlToLanguage(sourceUrls[0] ?? config.sourceBase, config.sourceLanguage, language, {
      urlStrategy: "custom",
      languageBases: config.languageBases,
    }, config.sourceBase),
  }));
  for (const target of targets) await validateScanUrl(target.sample, guard);

  const viewports = config.viewports.length > 0 ? config.viewports : (["desktop"] as ViewportName[]);
  const total = sourceUrls.length * viewports.length * (1 + config.targetLanguages.length);
  await deps.onDiscovered?.(total);

  const visits: Visit[] = [];
  const linkStatuses = new Map<string, LinkCheckResult[]>();
  let completed = 0;
  const browser = await launchBrowser();
  try {
    for (const viewport of viewports) {
      const size = viewportSize(viewport, config.fluidWidth);
      const context = await browser.newContext({ viewport: { width: size.width, height: size.height } });
      await guardContext(context, guard);
      const page = await context.newPage();
      try {
        for (const sourceUrl of sourceUrls) {
          if (Date.now() - started > timeoutMs) throw new Error("The scan exceeded the configured time limit.");
          if (await deps.shouldCancel?.()) return { issues: [], pages: visits.map((visit) => visit.page) };
          const group = sourceUrl;
          const sourcePage = await visitPage(page, {
            url: sourceUrl,
            language: config.sourceLanguage,
            viewport,
            config,
            saveScreenshot,
          });
          visits.push({ group, role: "source", page: sourcePage });
          if (viewport === viewports[0]) linkStatuses.set(pageKey(sourcePage), await checkLinks(sourcePage, guard));
          completed += 1;
          await deps.onProgress?.(completed, total);

          for (const language of config.targetLanguages) {
            if (Date.now() - started > timeoutMs) throw new Error("The scan exceeded the configured time limit.");
            if (await deps.shouldCancel?.()) return { issues: [], pages: visits.map((visit) => visit.page) };
            const targetUrl = mapUrlToLanguage(sourceUrl, config.sourceLanguage, language, {
              urlStrategy: "custom",
              languageBases: config.languageBases,
            }, config.sourceBase);
            const targetPage = await visitPage(page, { url: targetUrl, language, viewport, config, saveScreenshot });
            visits.push({ group, role: "target", page: targetPage });
            if (viewport === viewports[0]) linkStatuses.set(pageKey(targetPage), await checkLinks(targetPage, guard));
            completed += 1;
            await deps.onProgress?.(completed, total);
          }
        }
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }

  const primaryViewport = viewports[0];
  const issues: IssueDraft[] = [];
  const languages = [config.sourceLanguage, ...config.targetLanguages];
  const groups = [...new Set(visits.map((visit) => visit.group))];

  for (const group of groups) {
    const source = visits.find((visit) => visit.group === group && visit.role === "source" && visit.page.viewport === primaryViewport)?.page;
    if (!source) continue;
    if (source.error) issues.push(pageErrorIssue(source));
    issues.push(...findMetadataIssues({
      page: source,
      expectedLanguage: config.sourceLanguage,
      brandTerms: config.brandTerms,
      websiteName: config.websiteName,
    }));
    const sourceNav = findLanguageNavigationIssue(source, languages);
    if (sourceNav) issues.push(sourceNav);
    issues.push(...findStaticLinkIssues(source), ...issuesFromLinkStatuses(source, linkStatuses.get(pageKey(source)) ?? []));

    for (const language of config.targetLanguages) {
      const target = visits.find((visit) => visit.group === group && visit.page.language === language && visit.page.viewport === primaryViewport)?.page;
      if (!target) continue;
      if (target.error) {
        issues.push(pageErrorIssue(target));
        continue;
      }
      issues.push(...findTranslationIssues({
        source,
        target,
        brandTerms: config.brandTerms,
        technicalTerms: config.technicalTerms,
        websiteName: config.websiteName,
      }));
      issues.push(...findMetadataIssues({
        page: target,
        expectedLanguage: language,
        source,
        brandTerms: config.brandTerms,
        websiteName: config.websiteName,
      }));
      const nav = findLanguageNavigationIssue(target, languages);
      if (nav) issues.push(nav);
      issues.push(...findStaticLinkIssues(target), ...issuesFromLinkStatuses(target, linkStatuses.get(pageKey(target)) ?? []));
    }
  }

  for (const visit of visits) {
    if (!visit.page.error) issues.push(...findOverflowIssues(visit.page));
  }

  for (const viewport of viewports) {
    for (const group of groups) {
      const source = visits.find((visit) => visit.group === group && visit.role === "source" && visit.page.viewport === viewport)?.page;
      if (!source || source.error) continue;
      for (const language of config.targetLanguages) {
        const target = visits.find((visit) => visit.group === group && visit.page.language === language && visit.page.viewport === viewport)?.page;
        if (!target || target.error) continue;
        issues.push(...findLayoutIssues(source, target));
      }
    }
  }

  const primaryPages = visits.filter((visit) => visit.page.viewport === primaryViewport).map((visit) => visit.page);
  issues.push(...findTerminologyIssues({
    sourcePages: primaryPages.filter((page) => page.language === config.sourceLanguage),
    targetPages: primaryPages.filter((page) => page.language !== config.sourceLanguage),
    brandTerms: config.brandTerms,
    technicalTerms: config.technicalTerms,
  }));

  return { issues: dedupeIssues(issues), pages: visits.map((visit) => visit.page) };
}

function pageKey(page: ExtractedPage): string {
  return `${page.viewport}|${page.url}`;
}

async function visitPage(
  page: import("playwright").Page,
  input: {
    url: string;
    language: string;
    viewport: ViewportName;
    config: PipelineConfig;
    saveScreenshot: (key: string, bytes: Buffer) => Promise<string>;
  },
): Promise<ExtractedPage> {
  try {
    await validateScanUrl(input.url, { allowLocalhost: input.config.allowLocalhost, lookup: input.config.lookup });
    const response = await page.goto(input.url, { waitUntil: "domcontentloaded", timeout: 20_000 });
    await page.waitForTimeout(200);
    const extracted = await extractPage(page, { ...input, fluidWidth: input.config.fluidWidth });
    if (response && response.status() >= 400) {
      extracted.error = `Page returned HTTP ${response.status()}.`;
    }
    try {
      const bytes = await page.screenshot({ type: "png" });
      extracted.screenshotKey = await input.saveScreenshot(
        screenshotKey(input.config.userId, input.config.scanId, `${input.url}|${input.viewport}`),
        bytes,
      );
    } catch {
      extracted.screenshotKey = null;
    }
    return extracted;
  } catch (error) {
    return {
      url: input.url,
      finalUrl: input.url,
      language: input.language,
      viewport: input.viewport,
      viewportSize: viewportSize(input.viewport, input.config.fluidWidth),
      metadata: { title: "", description: "", htmlLang: "", canonical: "", hreflangs: [] },
      elements: [],
      links: [],
      buttons: [],
      screenshotKey: null,
      error: error instanceof Error ? error.message : "The page could not be opened.",
    };
  }
}

async function checkLinks(page: ExtractedPage, guard: { allowLocalhost?: boolean; lookup?: DnsLookup }): Promise<LinkCheckResult[]> {
  const results: LinkCheckResult[] = [];
  const seen = new Set<string>();
  for (const link of page.links) {
    if (results.length >= 12) break;
    let href = link.href;
    try {
      href = new URL(link.href, page.finalUrl || page.url).toString();
    } catch {
      continue;
    }
    if (!sameSite(href, page.url) || seen.has(href)) continue;
    seen.add(href);
    try {
      const response = await safeFetch(href, { ...guard, timeoutMs: 10_000, maxBytes: 20_000 });
      results.push({ href, status: response.status });
    } catch (error) {
      results.push({ href, status: null, error: error instanceof Error ? error.message : "Request failed." });
    }
  }
  return results;
}

function pageErrorIssue(page: ExtractedPage): IssueDraft {
  return {
    category: "broken_link",
    severity: "high",
    language: page.language,
    pageUrl: page.url,
    elementSelector: null,
    sourceText: null,
    targetText: null,
    title: "Page could not be opened",
    description: page.error ?? "The scanner could not open this URL.",
    evidence: { viewport: page.viewport, targetUrl: page.url },
    screenshotKey: null,
    aiRecommendation: null,
    confidence: 0.8,
  };
}
