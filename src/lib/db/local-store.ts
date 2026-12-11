import { mkdir, open, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DEFAULT_PROJECT_SETTINGS } from "@/lib/constants";
import type {
  DashboardStats,
  IssueRecord,
  Project,
  ProjectSettings,
  PublicUser,
  Scan,
  ScanConfig,
  ScannedPageRecord,
  VisualComparison,
} from "@/lib/domain";
import { dataDir } from "@/lib/scanner/screenshot-manager";
import type { DataStore, StoredReport, StoredUser } from "@/lib/db/types";

interface ResetToken {
  userId: string;
  tokenHash: string;
  expiresAt: string;
}

interface DatabaseFile {
  users: StoredUser[];
  projects: Project[];
  scans: Scan[];
  pages: ScannedPageRecord[];
  issues: IssueRecord[];
  reports: StoredReport[];
  resetTokens: ResetToken[];
  visualComparisons: VisualComparison[];
}

function emptyDb(): DatabaseFile {
  return { users: [], projects: [], scans: [], pages: [], issues: [], reports: [], resetTokens: [], visualComparisons: [] };
}

function asSettings(value: ProjectSettings | undefined): ProjectSettings {
  return { ...DEFAULT_PROJECT_SETTINGS, ...value, languageBases: value?.languageBases ?? {} };
}

const stores = new Map<string, DataStore>();


export function getLocalStore(): DataStore {
  const directory = dataDir();
  const existing = stores.get(directory);
  if (existing) return existing;
  const store = createLocalStore(directory);
  stores.set(directory, store);
  return store;
}

export function createLocalStore(directory = dataDir()): DataStore {
  const file = path.join(directory, "db.json");
  let chain: Promise<unknown> = Promise.resolve();

  async function withDb<T>(mutate: boolean, fn: (db: DatabaseFile) => T | Promise<T>): Promise<T> {
    const run = async () => {
      await mkdir(directory, { recursive: true });
      const release = await acquireLock(directory);
      try {
        let db = emptyDb();
        try {
          db = { ...emptyDb(), ...JSON.parse(await readFile(/*turbopackIgnore: true*/ file, "utf8")) };
        } catch {
          db = emptyDb();
        }
        const result = await fn(db);
        if (mutate) {
          const temp = `${file}.${randomUUID()}.tmp`;
          await writeFile(/*turbopackIgnore: true*/ temp, JSON.stringify(db));
          await rename(temp, file);
        }
        return result;
      } finally {
        await release();
      }
    };
    const next = chain.then(run, run);
    chain = next.then(() => undefined, () => undefined);
    return next;
  }

  return {
    async createUser(input) {
      return withDb(true, (db) => {
        const email = input.email.trim().toLowerCase();
        if (db.users.some((user) => user.email === email)) throw new Error("An account with this email already exists.");
        const user: StoredUser = { id: randomUUID(), email, fullName: input.fullName.trim(), passwordHash: input.passwordHash };
        db.users.push(user);
        return publicUser(user);
      });
    },
    async findUserByEmail(email) {
      return withDb(false, (db) => db.users.find((user) => user.email === email.trim().toLowerCase()) ?? null);
    },
    async findUserById(id) {
      return withDb(false, (db) => {
        const user = db.users.find((item) => item.id === id);
        return user ? publicUser(user) : null;
      });
    },
    async updatePassword(userId, passwordHash) {
      await withDb(true, (db) => {
        const user = db.users.find((item) => item.id === userId);
        if (!user) throw new Error("Account not found.");
        user.passwordHash = passwordHash;
      });
    },
    async saveResetToken(userId, tokenHash, expiresAt) {
      await withDb(true, (db) => {
        db.resetTokens = db.resetTokens.filter((token) => token.userId !== userId);
        db.resetTokens.push({ userId, tokenHash, expiresAt });
      });
    },
    async consumeResetToken(tokenHash) {
      return withDb(true, (db) => {
        const token = db.resetTokens.find((item) => item.tokenHash === tokenHash);
        db.resetTokens = db.resetTokens.filter((item) => item.tokenHash !== tokenHash);
        if (!token || new Date(token.expiresAt).getTime() < Date.now()) return null;
        return token.userId;
      });
    },
    async listProjects(userId) {
      return withDb(false, (db) => db.projects.filter((project) => project.userId === userId).map(normalizeProject).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    },
    async getProject(userId, id) {
      return withDb(false, (db) => {
        const project = db.projects.find((item) => item.id === id && item.userId === userId);
        return project ? normalizeProject(project) : null;
      });
    },
    async createProject(project) {
      return withDb(true, (db) => {
        db.projects.push(normalizeProject(project));
        return normalizeProject(project);
      });
    },
    async updateProject(userId, id, patch) {
      return withDb(true, (db) => {
        const project = db.projects.find((item) => item.id === id && item.userId === userId);
        if (!project) return null;
        Object.assign(project, patch, { id, userId, updatedAt: new Date().toISOString(), settings: patch.settings ? asSettings(patch.settings) : project.settings });
        return normalizeProject(project);
      });
    },
    async deleteProject(userId, id) {
      return withDb(true, (db) => {
        const project = db.projects.find((item) => item.id === id && item.userId === userId);
        if (!project) return false;
        const scanIds = new Set(db.scans.filter((scan) => scan.projectId === id).map((scan) => scan.id));
        db.projects = db.projects.filter((item) => item.id !== id);
        db.scans = db.scans.filter((scan) => scan.projectId !== id);
        db.pages = db.pages.filter((page) => !scanIds.has(page.scanId));
        db.issues = db.issues.filter((issue) => !scanIds.has(issue.scanId));
        db.reports = db.reports.filter((report) => !scanIds.has(report.scanId));
        return true;
      });
    },
    async listScans(userId) {
      return withDb(false, (db) => db.scans.filter((scan) => scan.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    },
    async getScan(userId, id) {
      return withDb(false, (db) => db.scans.find((scan) => scan.id === id && scan.userId === userId) ?? null);
    },
    async getScanById(id) {
      return withDb(false, (db) => db.scans.find((scan) => scan.id === id) ?? null);
    },
    async createScan(scan) {
      return withDb(true, (db) => {
        db.scans.push(scan);
        return scan;
      });
    },
    async updateScan(id, patch, userId) {
      return withDb(true, (db) => {
        const scan = db.scans.find((item) => item.id === id && (!userId || item.userId === userId));
        if (!scan) return null;
        Object.assign(scan, patch, { id, userId: scan.userId, projectId: scan.projectId });
        return scan;
      });
    },
    async claimNextPendingScan() {
      return withDb(true, (db) => {
        const scan = db.scans.find((item) => item.status === "pending");
        if (!scan) return null;
        scan.status = "running";
        scan.startedAt = new Date().toISOString();
        return scan;
      });
    },
    async replacePages(scanId, pages) {
      await withDb(true, (db) => {
        db.pages = db.pages.filter((page) => page.scanId !== scanId);
        db.pages.push(...pages);
      });
    },
    async listPages(scanId) {
      return withDb(false, (db) => db.pages.filter((page) => page.scanId === scanId));
    },
    async replaceIssues(scanId, issues) {
      await withDb(true, (db) => {
        db.issues = db.issues.filter((issue) => issue.scanId !== scanId);
        db.issues.push(...issues);
      });
    },
    async listIssues(userId, scanId) {
      return withDb(false, (db) => {
        const scan = db.scans.find((item) => item.id === scanId && item.userId === userId);
        if (!scan) return [];
        return db.issues.filter((issue) => issue.scanId === scanId);
      });
    },
    async getIssue(userId, issueId) {
      return withDb(false, (db) => {
        const issue = db.issues.find((item) => item.id === issueId);
        if (!issue) return null;
        const scan = db.scans.find((item) => item.id === issue.scanId && item.userId === userId);
        return scan ? issue : null;
      });
    },
    async updateIssueStatus(userId, issueId, status) {
      return withDb(true, (db) => {
        const issue = db.issues.find((item) => item.id === issueId);
        if (!issue) return null;
        const scan = db.scans.find((item) => item.id === issue.scanId && item.userId === userId);
        if (!scan) return null;
        issue.status = status;
        return issue;
      });
    },
    async createReport(report) {
      return withDb(true, (db) => {
        db.reports.push(report);
        return report;
      });
    },
    async getReport(userId, id) {
      return withDb(false, (db) => db.reports.find((report) => report.id === id && report.userId === userId) ?? null);
    },
    async listReports(userId) {
      return withDb(false, (db) => db.reports.filter((report) => report.userId === userId).map((report) => {
        const scan = db.scans.find((item) => item.id === report.scanId);
        const project = db.projects.find((item) => item.id === scan?.projectId);
        return { ...report, projectName: project?.name ?? "Project", scanCreatedAt: scan?.createdAt ?? report.createdAt };
      }).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    },
    async dashboard(userId) {
      return withDb(false, (db) => buildDashboard(db, userId));
    },
    async listVisualComparisons(userId) {
      return withDb(false, (db) => (db.visualComparisons ?? []).filter((item) => item.userId === userId).map((item) => ({ ...item, fluidWidth: item.fluidWidth ?? null })).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    },
    async getVisualComparison(userId, id) {
      return withDb(false, (db) => (db.visualComparisons ?? []).find((item) => item.id === id && item.userId === userId) ?? null);
    },
    async createVisualComparison(comparison) {
      return withDb(true, (db) => {
        db.visualComparisons ??= [];
        db.visualComparisons.push(comparison);
        return comparison;
      });
    },
  };
}

function publicUser(user: StoredUser): PublicUser {
  return { id: user.id, email: user.email, fullName: user.fullName };
}

function normalizeProject(project: Project): Project {
  return { ...project, websiteName: project.websiteName ?? "", sitemapUrl: project.sitemapUrl ?? "", settings: asSettings(project.settings) };
}

function buildDashboard(db: DatabaseFile, userId: string): DashboardStats {
  const projects = db.projects.filter((project) => project.userId === userId);
  const scans = db.scans.filter((scan) => scan.userId === userId);
  const scanIds = new Set(scans.map((scan) => scan.id));
  const issues = db.issues.filter((issue) => scanIds.has(issue.scanId) && issue.status !== "ignored");
  const completed = scans.filter((scan) => scan.status === "completed" && scan.qualityScore !== null);
  const byLanguage = new Map<string, number>();
  const byCategory = new Map<string, number>();
  for (const issue of issues) {
    byLanguage.set(issue.language, (byLanguage.get(issue.language) ?? 0) + 1);
    byCategory.set(issue.category, (byCategory.get(issue.category) ?? 0) + 1);
  }
  return {
    projectCount: projects.length,
    pagesScanned: scans.reduce((sum, scan) => sum + scan.pagesCompleted, 0),
    issueCount: issues.length,
    criticalCount: issues.filter((issue) => issue.severity === "critical").length,
    warningCount: issues.filter((issue) => issue.severity !== "critical").length,
    qualityScore: completed.length ? Math.round(completed.reduce((sum, scan) => sum + (scan.qualityScore ?? 0), 0) / completed.length) : null,
    recentScans: scans.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8).map((scan) => ({
      ...scan,
      projectName: projects.find((project) => project.id === scan.projectId)?.name ?? "Project",
    })),
    issuesByLanguage: [...byLanguage.entries()].map(([language, count]) => ({ language, count })),
    issuesByCategory: [...byCategory.entries()].map(([category, count]) => ({ category, count })),
    activity: activity(scans),
  };
}

function activity(scans: Scan[]): { date: string; scans: number }[] {
  const days: { date: string; scans: number }[] = [];
  const today = new Date();
  for (let offset = 13; offset >= 0; offset -= 1) {
    const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - offset));
    const key = day.toISOString().slice(0, 10);
    days.push({ date: key, scans: scans.filter((scan) => scan.createdAt.slice(0, 10) === key).length });
  }
  return days;
}

async function acquireLock(directory: string): Promise<() => Promise<void>> {
  const lock = path.join(directory, "db.lock");
  const started = Date.now();
  for (;;) {
    try {
      const handle = await open(lock, "wx");
      await handle.writeFile(String(process.pid));
      return async () => {
        await handle.close();
        await rm(lock, { force: true });
      };
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EEXIST") throw error;
      try {
        const info = await stat(lock);
        if (Date.now() - info.mtimeMs > 15_000) await rm(lock, { force: true });
      } catch {
        // The lock disappeared while we waited.
      }
      if (Date.now() - started > 20_000) throw new Error("Timed out waiting for the local database lock.");
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
  }
}

export function emptyScanConfig(): ScanConfig {
  return {
    sourceLanguage: "en",
    targetLanguages: [],
    languageBases: {},
    sourceBase: "",
    discoveryMode: "crawl",
    sitemapUrl: "",
    manualUrls: [],
    excludePatterns: [],
    maxPages: 10,
    viewports: ["desktop"],
    brandTerms: [],
    technicalTerms: [],
    websiteName: "",
  };
}
