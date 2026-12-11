import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_PROJECT_SETTINGS } from "@/lib/constants";
import {
  VIEWPORT_NAMES,
  type DashboardStats,
  type IssueRecord,
  type IssueStatus,
  type Project,
  type ProjectSettings,
  type Scan,
  type ScanConfig,
  type ScannedPageRecord,
  type ViewportName,
  type VisualComparison,
} from "@/lib/domain";
import { projectSettingsSchema } from "@/lib/validations/schemas";
import type { DataStore, ReportListItem, StoredReport } from "@/lib/db/types";

type Row = Record<string, unknown>;

export function createSupabaseStore(client: SupabaseClient): DataStore {
  return {
    createUser() {
      return Promise.reject(new Error("Development accounts are disabled when Supabase Auth is configured."));
    },
    async findUserByEmail() {
      return null;
    },
    async findUserById() {
      return null;
    },
    async updatePassword() {
      throw new Error("Password updates go through Supabase Auth.");
    },
    async saveResetToken() {
      throw new Error("Password resets go through Supabase Auth.");
    },
    async consumeResetToken() {
      return null;
    },
    async listProjects(userId) {
      const { data, error } = await client.from("projects").select("*").eq("user_id", userId).order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []).map(mapProject);
    },
    async getProject(userId, id) {
      const { data, error } = await client.from("projects").select("*").eq("user_id", userId).eq("id", id).maybeSingle();
      if (error) throw new Error(error.message);
      return data ? mapProject(data) : null;
    },
    async createProject(project) {
      const { data, error } = await client.from("projects").insert(projectToRow(project)).select("*").single();
      if (error) throw new Error(error.message);
      return mapProject(data);
    },
    async updateProject(userId, id, patch) {
      const { data, error } = await client.from("projects").update(projectPatch(patch)).eq("user_id", userId).eq("id", id).select("*").maybeSingle();
      if (error) throw new Error(error.message);
      return data ? mapProject(data) : null;
    },
    async deleteProject(userId, id) {
      const { data, error } = await client.from("projects").delete().eq("user_id", userId).eq("id", id).select("id");
      if (error) throw new Error(error.message);
      return Boolean(data && data.length > 0);
    },
    async listScans(userId) {
      const { data, error } = await client.from("scans").select("*").eq("user_id", userId).order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []).map(mapScan);
    },
    async getScan(userId, id) {
      const { data, error } = await client.from("scans").select("*").eq("user_id", userId).eq("id", id).maybeSingle();
      if (error) throw new Error(error.message);
      return data ? mapScan(data) : null;
    },
    async getScanById(id) {
      const { data, error } = await client.from("scans").select("*").eq("id", id).maybeSingle();
      if (error) throw new Error(error.message);
      return data ? mapScan(data) : null;
    },
    async createScan(scan) {
      const { data, error } = await client.from("scans").insert(scanToRow(scan)).select("*").single();
      if (error) throw new Error(error.message);
      return mapScan(data);
    },
    async updateScan(id, patch, userId) {
      let query = client.from("scans").update(scanPatch(patch)).eq("id", id);
      if (userId) query = query.eq("user_id", userId);
      const { data, error } = await query.select("*").maybeSingle();
      if (error) throw new Error(error.message);
      return data ? mapScan(data) : null;
    },
    async claimNextPendingScan() {
      const { data, error } = await client.from("scans").select("*").eq("status", "pending").order("created_at", { ascending: true }).limit(1);
      if (error) throw new Error(error.message);
      const row = data?.[0];
      if (!row) return null;
      const { data: claimed, error: updateError } = await client.from("scans").update({
        status: "running",
        started_at: new Date().toISOString(),
      }).eq("id", row.id).eq("status", "pending").select("*");
      if (updateError) throw new Error(updateError.message);
      return claimed?.[0] ? mapScan(claimed[0]) : null;
    },
    async replacePages(scanId, pages) {
      const deleted = await client.from("scanned_pages").delete().eq("scan_id", scanId);
      if (deleted.error) throw new Error(deleted.error.message);
      if (pages.length === 0) return;
      const inserted = await client.from("scanned_pages").insert(pages.map(pageToRow));
      if (inserted.error) throw new Error(inserted.error.message);
    },
    async listPages(scanId) {
      const { data, error } = await client.from("scanned_pages").select("*").eq("scan_id", scanId);
      if (error) throw new Error(error.message);
      return (data ?? []).map(mapPage);
    },
    async replaceIssues(scanId, issues) {
      const deleted = await client.from("issues").delete().eq("scan_id", scanId);
      if (deleted.error) throw new Error(deleted.error.message);
      if (issues.length === 0) return;
      const inserted = await client.from("issues").insert(issues.map(issueToRow));
      if (inserted.error) throw new Error(inserted.error.message);
    },
    async listIssues(userId, scanId) {
      const scan = await this.getScan(userId, scanId);
      if (!scan) return [];
      const { data, error } = await client.from("issues").select("*").eq("scan_id", scanId);
      if (error) throw new Error(error.message);
      return (data ?? []).map(mapIssue);
    },
    async getIssue(userId, issueId) {
      const { data, error } = await client.from("issues").select("*").eq("id", issueId).maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      const scan = await this.getScan(userId, String(data.scan_id));
      return scan ? mapIssue(data) : null;
    },
    async updateIssueStatus(userId, issueId, status) {
      const existing = await this.getIssue(userId, issueId);
      if (!existing) return null;
      const { data, error } = await client.from("issues").update({ status }).eq("id", issueId).select("*").maybeSingle();
      if (error) throw new Error(error.message);
      return data ? mapIssue(data) : null;
    },
    async createReport(report) {
      const { data, error } = await client.from("scan_reports").insert({
        id: report.id,
        scan_id: report.scanId,
        user_id: report.userId,
        file_url: report.fileUrl,
        format: report.format,
        created_at: report.createdAt,
      }).select("*").single();
      if (error) throw new Error(error.message);
      return mapReport(data);
    },
    async getReport(userId, id) {
      const { data, error } = await client.from("scan_reports").select("*").eq("user_id", userId).eq("id", id).maybeSingle();
      if (error) throw new Error(error.message);
      return data ? { ...mapReport(data), userId: String(data.user_id) } : null;
    },
    async listReports(userId) {
      const { data, error } = await client.from("scan_reports").select("*, scans(created_at, projects(name))").eq("user_id", userId).order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) => {
        const scan = row.scans as { created_at?: string; projects?: { name?: string } | { name?: string }[] } | null;
        const project = Array.isArray(scan?.projects) ? scan?.projects[0] : scan?.projects;
        return {
          ...mapReport(row),
          projectName: project?.name ?? "Project",
          scanCreatedAt: scan?.created_at ?? String(row.created_at),
        } satisfies ReportListItem;
      });
    },
    async dashboard(userId) {
      const scans = await this.listScans(userId);
      const projects = await this.listProjects(userId);
      const scanIds = scans.map((scan) => scan.id);
      let issues: IssueRecord[] = [];
      if (scanIds.length > 0) {
        const { data, error } = await client.from("issues").select("*").in("scan_id", scanIds);
        if (error) throw new Error(error.message);
        issues = (data ?? []).map(mapIssue).filter((issue) => issue.status !== "ignored");
      }
      return dashboardFrom(projects, scans, issues);
    },
    async listVisualComparisons(userId) {
      const { data, error } = await client.from("visual_comparisons").select("*").eq("user_id", userId).order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []).map(mapVisualComparison);
    },
    async getVisualComparison(userId, id) {
      const { data, error } = await client.from("visual_comparisons").select("*").eq("user_id", userId).eq("id", id).maybeSingle();
      if (error) throw new Error(error.message);
      return data ? mapVisualComparison(data) : null;
    },
    async createVisualComparison(comparison) {
      const { data, error } = await client.from("visual_comparisons").insert(visualComparisonToRow(comparison)).select("*").single();
      if (error) throw new Error(error.message);
      return mapVisualComparison(data);
    },
  };
}

function dashboardFrom(projects: Project[], scans: Scan[], issues: IssueRecord[]): DashboardStats {
  const completed = scans.filter((scan) => scan.status === "completed" && scan.qualityScore !== null);
  const byLanguage = new Map<string, number>();
  const byCategory = new Map<string, number>();
  for (const issue of issues) {
    byLanguage.set(issue.language, (byLanguage.get(issue.language) ?? 0) + 1);
    byCategory.set(issue.category, (byCategory.get(issue.category) ?? 0) + 1);
  }
  const today = new Date();
  const activity = [];
  for (let offset = 13; offset >= 0; offset -= 1) {
    const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - offset));
    const key = day.toISOString().slice(0, 10);
    activity.push({ date: key, scans: scans.filter((scan) => scan.createdAt.slice(0, 10) === key).length });
  }
  return {
    projectCount: projects.length,
    pagesScanned: scans.reduce((sum, scan) => sum + scan.pagesCompleted, 0),
    issueCount: issues.length,
    criticalCount: issues.filter((issue) => issue.severity === "critical").length,
    warningCount: issues.filter((issue) => issue.severity !== "critical").length,
    qualityScore: completed.length ? Math.round(completed.reduce((sum, scan) => sum + (scan.qualityScore ?? 0), 0) / completed.length) : null,
    recentScans: scans.slice(0, 8).map((scan) => ({ ...scan, projectName: projects.find((project) => project.id === scan.projectId)?.name ?? "Project" })),
    issuesByLanguage: [...byLanguage.entries()].map(([language, count]) => ({ language, count })),
    issuesByCategory: [...byCategory.entries()].map(([category, count]) => ({ category, count })),
    activity,
  };
}

function mapProject(row: Row): Project {
  const parsed = projectSettingsSchema.safeParse(row.settings ?? {});
  return {
    id: String(row.id),
    userId: String(row.user_id),
    name: String(row.name ?? ""),
    websiteName: String(row.website_name ?? ""),
    baseUrl: String(row.base_url ?? ""),
    sourceLanguage: String(row.source_language ?? "en"),
    targetLanguages: Array.isArray(row.target_languages) ? row.target_languages.map(String) : [],
    sitemapUrl: String(row.sitemap_url ?? ""),
    settings: parsed.success ? parsed.data as ProjectSettings : { ...DEFAULT_PROJECT_SETTINGS },
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function projectToRow(project: Project) {
  return {
    id: project.id,
    user_id: project.userId,
    name: project.name,
    website_name: project.websiteName,
    base_url: project.baseUrl,
    source_language: project.sourceLanguage,
    target_languages: project.targetLanguages,
    sitemap_url: project.sitemapUrl || null,
    settings: project.settings,
    created_at: project.createdAt,
    updated_at: project.updatedAt,
  };
}

function projectPatch(patch: Partial<Project>) {
  const row: Row = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.websiteName !== undefined) row.website_name = patch.websiteName;
  if (patch.baseUrl !== undefined) row.base_url = patch.baseUrl;
  if (patch.sourceLanguage !== undefined) row.source_language = patch.sourceLanguage;
  if (patch.targetLanguages !== undefined) row.target_languages = patch.targetLanguages;
  if (patch.sitemapUrl !== undefined) row.sitemap_url = patch.sitemapUrl || null;
  if (patch.settings !== undefined) row.settings = patch.settings;
  return row;
}

function mapScan(row: Row): Scan {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    userId: String(row.user_id),
    status: row.status as Scan["status"],
    totalPages: Number(row.total_pages ?? 0),
    pagesCompleted: Number(row.pages_completed ?? 0),
    totalIssues: Number(row.total_issues ?? 0),
    qualityScore: row.quality_score === null || row.quality_score === undefined ? null : Number(row.quality_score),
    startedAt: row.started_at ? String(row.started_at) : null,
    completedAt: row.completed_at ? String(row.completed_at) : null,
    errorMessage: row.error_message ? String(row.error_message) : null,
    config: (row.config ?? {}) as ScanConfig,
    createdAt: String(row.created_at),
  };
}

function scanToRow(scan: Scan) {
  return {
    id: scan.id,
    project_id: scan.projectId,
    user_id: scan.userId,
    status: scan.status,
    total_pages: scan.totalPages,
    pages_completed: scan.pagesCompleted,
    total_issues: scan.totalIssues,
    quality_score: scan.qualityScore,
    started_at: scan.startedAt,
    completed_at: scan.completedAt,
    error_message: scan.errorMessage,
    config: scan.config,
    created_at: scan.createdAt,
  };
}

function scanPatch(patch: Partial<Scan>) {
  const row: Row = {};
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.totalPages !== undefined) row.total_pages = patch.totalPages;
  if (patch.pagesCompleted !== undefined) row.pages_completed = patch.pagesCompleted;
  if (patch.totalIssues !== undefined) row.total_issues = patch.totalIssues;
  if (patch.qualityScore !== undefined) row.quality_score = patch.qualityScore;
  if (patch.startedAt !== undefined) row.started_at = patch.startedAt;
  if (patch.completedAt !== undefined) row.completed_at = patch.completedAt;
  if (patch.errorMessage !== undefined) row.error_message = patch.errorMessage;
  if (patch.config !== undefined) row.config = patch.config;
  return row;
}

function mapPage(row: Row): ScannedPageRecord {
  return {
    id: String(row.id),
    scanId: String(row.scan_id),
    url: String(row.url),
    language: String(row.language),
    title: String(row.title ?? ""),
    status: row.status === "failed" ? "failed" : "ok",
    screenshotUrl: row.screenshot_url ? String(row.screenshot_url) : null,
    extractedContent: row.extracted_content ?? null,
    viewport: (row.viewport as ScannedPageRecord["viewport"]) || "desktop",
    createdAt: String(row.created_at),
  };
}

function pageToRow(page: ScannedPageRecord) {
  return {
    id: page.id,
    scan_id: page.scanId,
    url: page.url,
    language: page.language,
    title: page.title,
    status: page.status,
    screenshot_url: page.screenshotUrl,
    extracted_content: page.extractedContent,
    viewport: page.viewport,
    created_at: page.createdAt,
  };
}

function mapIssue(row: Row): IssueRecord {
  return {
    id: String(row.id),
    scanId: String(row.scan_id),
    pageId: row.page_id ? String(row.page_id) : null,
    category: row.category as IssueRecord["category"],
    severity: row.severity as IssueRecord["severity"],
    status: row.status as IssueStatus,
    language: String(row.language ?? ""),
    elementSelector: row.element_selector ? String(row.element_selector) : null,
    sourceText: row.source_text === null || row.source_text === undefined ? null : String(row.source_text),
    targetText: row.target_text === null || row.target_text === undefined ? null : String(row.target_text),
    title: String(row.title ?? ""),
    description: String(row.description ?? ""),
    evidence: (row.evidence as Record<string, unknown>) ?? {},
    screenshotUrl: row.screenshot_url ? String(row.screenshot_url) : null,
    aiRecommendation: row.ai_recommendation ? String(row.ai_recommendation) : null,
    confidence: row.confidence === null || row.confidence === undefined ? null : Number(row.confidence),
    createdAt: String(row.created_at),
  };
}

function issueToRow(issue: IssueRecord) {
  return {
    id: issue.id,
    scan_id: issue.scanId,
    page_id: issue.pageId,
    category: issue.category,
    severity: issue.severity,
    status: issue.status,
    language: issue.language,
    element_selector: issue.elementSelector,
    source_text: issue.sourceText,
    target_text: issue.targetText,
    title: issue.title,
    description: issue.description,
    evidence: issue.evidence,
    screenshot_url: issue.screenshotUrl,
    ai_recommendation: issue.aiRecommendation,
    confidence: issue.confidence,
    created_at: issue.createdAt,
  };
}

function mapViewports(value: unknown): ViewportName[] {
  const names = new Set<ViewportName>(VIEWPORT_NAMES);
  if (!Array.isArray(value)) return ["desktop"];
  const selected = value.filter((item): item is ViewportName => typeof item === "string" && names.has(item as ViewportName));
  return selected.length > 0 ? selected : ["desktop"];
}

function mapVisualComparison(row: Row): VisualComparison {
  const status = String(row.status ?? "saved");
  return {
    id: String(row.id),
    userId: String(row.user_id),
    figmaUrl: String(row.figma_url),
    fileKey: String(row.file_key),
    nodeId: String(row.node_id),
    websiteUrl: String(row.website_url),
    viewports: mapViewports(row.viewports),
    fluidWidth: row.fluid_width === null || row.fluid_width === undefined ? null : Number(row.fluid_width),
    status: status === "queued" || status === "running" || status === "completed" || status === "failed" || status === "cancelled" ? status : "saved",
    createdAt: String(row.created_at),
  };
}

function visualComparisonToRow(comparison: VisualComparison) {
  return {
    id: comparison.id,
    user_id: comparison.userId,
    figma_url: comparison.figmaUrl,
    file_key: comparison.fileKey,
    node_id: comparison.nodeId,
    website_url: comparison.websiteUrl,
    viewports: comparison.viewports,
    fluid_width: comparison.fluidWidth,
    status: comparison.status,
    created_at: comparison.createdAt,
  };
}

function mapReport(row: Row): StoredReport {
  return {
    id: String(row.id),
    scanId: String(row.scan_id),
    userId: String(row.user_id ?? ""),
    fileUrl: String(row.file_url ?? ""),
    format: row.format === "csv" ? "csv" : "pdf",
    createdAt: String(row.created_at),
  };
}
