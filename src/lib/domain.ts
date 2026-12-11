export const ISSUE_CATEGORIES = [
  "missing_translation",
  "untranslated_text",
  "text_overflow",
  "layout_mismatch",
  "broken_link",
  "missing_metadata",
  "terminology_inconsistency",
  "language_navigation",
] as const;

export const SEVERITIES = ["critical", "high", "medium", "low"] as const;
export const ISSUE_STATUSES = ["open", "in_review", "fixed", "ignored"] as const;
export const SCAN_STATUSES = ["pending", "running", "completed", "failed", "cancelled"] as const;
export const VIEWPORT_NAMES = [
  "w1920",
  "w1600",
  "desktop",
  "w1400",
  "w1366",
  "w1280",
  "w1024",
  "tablet",
  "mobile",
  "fluid700",
] as const;
export const DISCOVERY_MODES = ["sitemap", "manual", "crawl"] as const;
export const URL_STRATEGIES = ["custom", "prefix", "subdomain", "query"] as const;

export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];
export type Severity = (typeof SEVERITIES)[number];
export type IssueStatus = (typeof ISSUE_STATUSES)[number];
export type ScanStatus = (typeof SCAN_STATUSES)[number];
export type ViewportName = (typeof VIEWPORT_NAMES)[number];
export type DiscoveryMode = (typeof DISCOVERY_MODES)[number];
export type UrlStrategy = (typeof URL_STRATEGIES)[number];

export interface PublicUser {
  id: string;
  email: string;
  fullName: string;
}

export interface ProjectSettings {
  urlStrategy: UrlStrategy;
  languageBases: Record<string, string>;
  excludePatterns: string[];
  brandTerms: string[];
  technicalTerms: string[];
  maxPages: number;
}

export interface Project {
  id: string;
  userId: string;
  name: string;
  websiteName: string;
  baseUrl: string;
  sourceLanguage: string;
  targetLanguages: string[];
  sitemapUrl: string;
  settings: ProjectSettings;
  createdAt: string;
  updatedAt: string;
}

export interface ScanConfig {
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
}

export interface Scan {
  id: string;
  projectId: string;
  userId: string;
  status: ScanStatus;
  totalPages: number;
  pagesCompleted: number;
  totalIssues: number;
  qualityScore: number | null;
  startedAt: string | null;
  completedAt: string | null;
  errorMessage: string | null;
  config: ScanConfig;
  createdAt: string;
}

export interface ScannedPageRecord {
  id: string;
  scanId: string;
  url: string;
  language: string;
  title: string;
  status: "ok" | "failed";
  screenshotUrl: string | null;
  extractedContent: unknown;
  viewport: ViewportName;
  createdAt: string;
}

export interface IssueRecord {
  id: string;
  scanId: string;
  pageId: string | null;
  category: IssueCategory;
  severity: Severity;
  status: IssueStatus;
  language: string;
  elementSelector: string | null;
  sourceText: string | null;
  targetText: string | null;
  title: string;
  description: string;
  evidence: Record<string, unknown>;
  screenshotUrl: string | null;
  aiRecommendation: string | null;
  confidence: number | null;
  createdAt: string;
}

export interface ScanReportRecord {
  id: string;
  scanId: string;
  fileUrl: string;
  format: "csv" | "pdf";
  createdAt: string;
}

export interface BoundingRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OverflowMeasurement {
  scrollWidth: number;
  clientWidth: number;
  scrollHeight: number;
  clientHeight: number;
  overflowX: string;
  overflowY: string;
  intentionallyScrollable: boolean;
}

export interface ExtractedElement {
  selector: string;
  tag: string;
  text: string;
  alt: string;
  placeholder: string;
  href: string | null;
  role: string;
  rect: BoundingRect;
  overflow: OverflowMeasurement;
}

export interface PageMetadata {
  title: string;
  description: string;
  htmlLang: string;
  canonical: string;
  hreflangs: { lang: string; href: string }[];
}

export interface ExtractedLink {
  href: string;
  text: string;
  selector: string;
}

export interface ExtractedButton {
  selector: string;
  text: string;
  type: string;
  associatedWithForm: boolean;
}

export interface ExtractedPage {
  url: string;
  finalUrl: string;
  language: string;
  viewport: ViewportName;
  viewportSize: { width: number; height: number };
  metadata: PageMetadata;
  elements: ExtractedElement[];
  links: ExtractedLink[];
  buttons: ExtractedButton[];
  screenshotKey: string | null;
  error: string | null;
}

export interface IssueDraft {
  category: IssueCategory;
  severity: Severity;
  language: string;
  pageUrl: string;
  elementSelector: string | null;
  sourceText: string | null;
  targetText: string | null;
  title: string;
  description: string;
  evidence: Record<string, unknown>;
  screenshotKey: string | null;
  aiRecommendation: string | null;
  confidence: number | null;
}

export const VISUAL_COMPARISON_STATUSES = ["saved", "queued", "running", "completed", "failed", "cancelled"] as const;
export type VisualComparisonStatus = (typeof VISUAL_COMPARISON_STATUSES)[number];

export interface VisualComparison {
  id: string;
  userId: string;
  figmaUrl: string;
  fileKey: string;
  nodeId: string;
  websiteUrl: string;
  viewports: ViewportName[];
  fluidWidth: number | null;
  status: VisualComparisonStatus;
  createdAt: string;
}

export interface DashboardStats {
  projectCount: number;
  pagesScanned: number;
  issueCount: number;
  criticalCount: number;
  warningCount: number;
  qualityScore: number | null;
  recentScans: Array<Scan & { projectName: string }>;
  issuesByLanguage: { language: string; count: number }[];
  issuesByCategory: { category: string; count: number }[];
  activity: { date: string; scans: number }[];
}
