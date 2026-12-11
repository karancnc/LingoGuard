import { randomUUID } from "node:crypto";
import { DEFAULT_FLUID_WIDTH, DEFAULT_PROJECT_SETTINGS, DEFAULT_TECHNICAL_TERMS } from "@/lib/constants";
import { allowLocalhostScans, maxPagesPerScan } from "@/lib/config";
import type { Project, ProjectSettings, Scan, ScanConfig } from "@/lib/domain";
import type { DataStore } from "@/lib/db/types";
import { ServiceError } from "@/lib/services/errors";
import { rateLimit } from "@/lib/security/rate-limit";
import { validateScanUrl, type DnsLookup } from "@/lib/security/url-guard";
import { suggestLanguageBase } from "@/lib/scanner/url-mapping";
import { formatZodError, projectInputSchema, projectPatchSchema, scanInputSchema, type ProjectInput } from "@/lib/validations/schemas";

interface ServiceOptions {
  lookup?: DnsLookup;
  allowLocalhost?: boolean;
}

function guardOptions(options?: ServiceOptions) {
  return { lookup: options?.lookup, allowLocalhost: options?.allowLocalhost ?? allowLocalhostScans() };
}

async function assertUrl(value: string, label: string, options?: ServiceOptions) {
  try {
    await validateScanUrl(value, guardOptions(options));
  } catch (error) {
    throw new ServiceError(`${label}: ${error instanceof Error ? error.message : "Invalid URL."}`, 400);
  }
}

async function validateProjectUrls(input: ProjectInput, options?: ServiceOptions) {
  await assertUrl(input.baseUrl, "Base URL", options);
  if (input.sitemapUrl) await assertUrl(input.sitemapUrl, "Sitemap URL", options);
  for (const [language, base] of Object.entries(input.settings?.languageBases ?? {})) {
    await assertUrl(base, `${language} URL`, options);
  }
}

function settingsFrom(input: ProjectInput, existing?: ProjectSettings): ProjectSettings {
  return {
    ...DEFAULT_PROJECT_SETTINGS,
    ...existing,
    ...input.settings,
    languageBases: input.settings?.languageBases ?? existing?.languageBases ?? {},
    excludePatterns: input.settings?.excludePatterns ?? existing?.excludePatterns ?? [],
    brandTerms: input.settings?.brandTerms ?? existing?.brandTerms ?? [],
    technicalTerms: input.settings?.technicalTerms ?? existing?.technicalTerms ?? DEFAULT_TECHNICAL_TERMS,
    maxPages: input.settings?.maxPages ?? existing?.maxPages ?? DEFAULT_PROJECT_SETTINGS.maxPages,
    urlStrategy: input.settings?.urlStrategy ?? existing?.urlStrategy ?? "prefix",
  };
}

export async function createProjectForUser(userId: string, input: unknown, store: DataStore, options?: ServiceOptions): Promise<Project> {
  const parsed = projectInputSchema.safeParse(input);
  if (!parsed.success) throw new ServiceError(formatZodError(parsed.error), 400);
  await validateProjectUrls(parsed.data, options);
  const now = new Date().toISOString();
  return store.createProject({
    id: randomUUID(),
    userId,
    name: parsed.data.name,
    websiteName: parsed.data.websiteName ?? "",
    baseUrl: parsed.data.baseUrl,
    sourceLanguage: parsed.data.sourceLanguage.toLowerCase(),
    targetLanguages: parsed.data.targetLanguages.map((language) => language.toLowerCase()),
    sitemapUrl: parsed.data.sitemapUrl ?? "",
    settings: settingsFrom(parsed.data),
    createdAt: now,
    updatedAt: now,
  });
}

export async function updateProjectForUser(userId: string, projectId: string, input: unknown, store: DataStore, options?: ServiceOptions): Promise<Project | null> {
  const existing = await store.getProject(userId, projectId);
  if (!existing) return null;
  const parsed = projectPatchSchema.safeParse(input);
  if (!parsed.success) throw new ServiceError(formatZodError(parsed.error), 400);
  const mergedResult = projectInputSchema.safeParse({
    name: parsed.data.name ?? existing.name,
    websiteName: parsed.data.websiteName ?? existing.websiteName,
    baseUrl: parsed.data.baseUrl ?? existing.baseUrl,
    sourceLanguage: parsed.data.sourceLanguage ?? existing.sourceLanguage,
    targetLanguages: parsed.data.targetLanguages ?? existing.targetLanguages,
    sitemapUrl: parsed.data.sitemapUrl ?? existing.sitemapUrl,
    settings: parsed.data.settings ?? existing.settings,
  });
  if (!mergedResult.success) throw new ServiceError(formatZodError(mergedResult.error), 400);
  const merged = mergedResult.data;
  await validateProjectUrls(merged, options);
  return store.updateProject(userId, projectId, {
    name: merged.name,
    websiteName: merged.websiteName ?? "",
    baseUrl: merged.baseUrl,
    sourceLanguage: merged.sourceLanguage.toLowerCase(),
    targetLanguages: merged.targetLanguages.map((language) => language.toLowerCase()),
    sitemapUrl: merged.sitemapUrl ?? "",
    settings: settingsFrom(merged, existing.settings),
  });
}

export async function createScanForUser(userId: string, input: unknown, store: DataStore, options?: ServiceOptions): Promise<Scan> {
  if (!rateLimit(`scan:${userId}`, 5, 60 * 60 * 1000)) {
    throw new ServiceError("Scan limit reached. Try again in an hour.", 429);
  }
  const parsed = scanInputSchema.safeParse(input);
  if (!parsed.success) throw new ServiceError(formatZodError(parsed.error), 400);
  const project = await store.getProject(userId, parsed.data.projectId);
  if (!project) throw new ServiceError("Project not found.", 404);

  const strategy = project.settings.urlStrategy === "custom" ? "prefix" : project.settings.urlStrategy;
  const languageBases = { ...project.settings.languageBases };
  if (!languageBases[project.sourceLanguage]) languageBases[project.sourceLanguage] = suggestLanguageBase(project.baseUrl, project.sourceLanguage, strategy);
  for (const language of project.targetLanguages) {
    if (!languageBases[language]) languageBases[language] = suggestLanguageBase(project.baseUrl, language, strategy);
  }
  for (const [language, base] of Object.entries(languageBases)) await assertUrl(base, `${language} URL`, options);
  if (parsed.data.sitemapUrl) await assertUrl(parsed.data.sitemapUrl, "Sitemap URL", options);
  for (const url of parsed.data.manualUrls) await assertUrl(url, "Manual URL", options);

  const config: ScanConfig = {
    sourceLanguage: project.sourceLanguage,
    targetLanguages: project.targetLanguages,
    languageBases,
    sourceBase: languageBases[project.sourceLanguage],
    discoveryMode: parsed.data.discoveryMode,
    sitemapUrl: parsed.data.sitemapUrl || project.sitemapUrl,
    manualUrls: parsed.data.manualUrls,
    excludePatterns: parsed.data.excludePatterns.length > 0 ? parsed.data.excludePatterns : project.settings.excludePatterns,
    maxPages: Math.min(parsed.data.maxPages ?? project.settings.maxPages, maxPagesPerScan()),
    viewports: parsed.data.viewports,
    fluidWidth: parsed.data.viewports.includes("fluid700") ? parsed.data.fluidWidth ?? DEFAULT_FLUID_WIDTH : undefined,
    brandTerms: project.settings.brandTerms,
    technicalTerms: project.settings.technicalTerms.length > 0 ? project.settings.technicalTerms : DEFAULT_TECHNICAL_TERMS,
    websiteName: project.websiteName,
  };

  return store.createScan({
    id: randomUUID(),
    projectId: project.id,
    userId,
    status: "pending",
    totalPages: 0,
    pagesCompleted: 0,
    totalIssues: 0,
    qualityScore: null,
    startedAt: null,
    completedAt: null,
    errorMessage: null,
    config,
    createdAt: new Date().toISOString(),
  });
}
