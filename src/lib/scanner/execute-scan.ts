import "server-only";
import { randomUUID } from "node:crypto";
import { enrichIssues } from "@/lib/ai/localization-analyzer";
import type { IssueRecord, Scan, ScannedPageRecord } from "@/lib/domain";
import { getWorkerStore } from "@/lib/db";
import { qualityScore } from "@/lib/scoring";
import { safeErrorMessage } from "@/lib/security/redact";
import { runScanPipeline, type PipelineConfig } from "@/lib/scanner/scan-pipeline";
import { saveLocalFile, screenshotRoot } from "@/lib/scanner/screenshot-manager";
import { uploadStoredObject } from "@/lib/storage";
import { allowLocalhostScans } from "@/lib/config";

export async function executeScan(scanId: string): Promise<void> {
  const store = getWorkerStore();
  const scan = await store.getScanById(scanId);
  if (!scan || scan.status === "cancelled") return;
  try {
    const result = await runScanPipeline(toPipelineConfig(scan), {
      shouldCancel: async () => (await store.getScanById(scanId))?.status === "cancelled",
      onDiscovered: async (total) => {
        await store.updateScan(scanId, { totalPages: total, status: "running" });
      },
      onProgress: async (completed, total) => {
        await store.updateScan(scanId, { pagesCompleted: completed, totalPages: total });
      },
      saveScreenshot: async (key, bytes) => {
        await saveLocalFile(screenshotRoot(), key, bytes);
        await uploadStoredObject(key, bytes, "image/png");
        return key;
      },
    });
    const latest = await store.getScanById(scanId);
    if (!latest || latest.status === "cancelled") return;

    const enriched = await enrichIssues(result.issues, result.pages);
    const createdAt = new Date().toISOString();
    const pages: ScannedPageRecord[] = result.pages.map((page) => ({
      id: randomUUID(),
      scanId,
      url: page.finalUrl || page.url,
      language: page.language,
      title: page.metadata.title,
      status: page.error ? "failed" : "ok",
      screenshotUrl: page.screenshotKey,
      viewport: page.viewport,
      createdAt,
      extractedContent: {
        metadata: page.metadata,
        error: page.error,
        elements: page.elements.map((element) => ({
          selector: element.selector,
          tag: element.tag,
          text: element.text,
          alt: element.alt,
          placeholder: element.placeholder,
        })),
      },
    }));
    const pageId = (url: string, language: string) => pages.find((page) => page.url === url && page.language === language)?.id ?? pages.find((page) => page.language === language)?.id ?? null;
    const issues: IssueRecord[] = enriched.map((issue) => ({
      id: randomUUID(),
      scanId,
      pageId: pageId(typeof issue.evidence.targetUrl === "string" ? issue.evidence.targetUrl : issue.pageUrl, issue.language),
      category: issue.category,
      severity: issue.severity,
      status: "open",
      language: issue.language,
      elementSelector: issue.elementSelector,
      sourceText: issue.sourceText,
      targetText: issue.targetText,
      title: issue.title,
      description: issue.description,
      evidence: issue.evidence,
      screenshotUrl: issue.screenshotKey,
      aiRecommendation: issue.aiRecommendation,
      confidence: issue.confidence,
      createdAt,
    }));
    await store.replacePages(scanId, pages);
    await store.replaceIssues(scanId, issues);
    await store.updateScan(scanId, {
      status: "completed",
      completedAt: createdAt,
      totalIssues: issues.length,
      qualityScore: qualityScore(issues),
      pagesCompleted: pages.length,
      totalPages: pages.length,
      errorMessage: null,
    });
  } catch (error) {
    const latest = await store.getScanById(scanId);
    if (latest?.status === "cancelled") return;
    await store.updateScan(scanId, {
      status: "failed",
      errorMessage: safeErrorMessage(error),
      completedAt: new Date().toISOString(),
    });
  }
}

function toPipelineConfig(scan: Scan): PipelineConfig {
  return {
    userId: scan.userId,
    scanId: scan.id,
    sourceLanguage: scan.config.sourceLanguage,
    targetLanguages: scan.config.targetLanguages,
    languageBases: scan.config.languageBases,
    sourceBase: scan.config.sourceBase,
    discoveryMode: scan.config.discoveryMode,
    sitemapUrl: scan.config.sitemapUrl,
    manualUrls: scan.config.manualUrls,
    excludePatterns: scan.config.excludePatterns,
    maxPages: scan.config.maxPages,
    viewports: scan.config.viewports,
    fluidWidth: scan.config.fluidWidth,
    brandTerms: scan.config.brandTerms,
    technicalTerms: scan.config.technicalTerms,
    websiteName: scan.config.websiteName,
    allowLocalhost: allowLocalhostScans(),
  };
}
