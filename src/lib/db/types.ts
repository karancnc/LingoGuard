import type {
  DashboardStats,
  IssueRecord,
  IssueStatus,
  Project,
  PublicUser,
  Scan,
  ScanReportRecord,
  ScannedPageRecord,
  VisualComparison,
} from "@/lib/domain";

export interface StoredUser extends PublicUser {
  passwordHash: string;
}

export interface StoredReport extends ScanReportRecord {
  userId: string;
}

export interface ReportListItem extends ScanReportRecord {
  projectName: string;
  scanCreatedAt: string;
}

export interface DataStore {
  createUser(input: { email: string; fullName: string; passwordHash: string }): Promise<PublicUser>;
  findUserByEmail(email: string): Promise<StoredUser | null>;
  findUserById(id: string): Promise<PublicUser | null>;
  updatePassword(userId: string, passwordHash: string): Promise<void>;
  saveResetToken(userId: string, tokenHash: string, expiresAt: string): Promise<void>;
  consumeResetToken(tokenHash: string): Promise<string | null>;
  listProjects(userId: string): Promise<Project[]>;
  getProject(userId: string, id: string): Promise<Project | null>;
  createProject(project: Project): Promise<Project>;
  updateProject(userId: string, id: string, patch: Partial<Project>): Promise<Project | null>;
  deleteProject(userId: string, id: string): Promise<boolean>;
  listScans(userId: string): Promise<Scan[]>;
  getScan(userId: string, id: string): Promise<Scan | null>;
  getScanById(id: string): Promise<Scan | null>;
  createScan(scan: Scan): Promise<Scan>;
  updateScan(id: string, patch: Partial<Scan>, userId?: string): Promise<Scan | null>;
  claimNextPendingScan(): Promise<Scan | null>;
  replacePages(scanId: string, pages: ScannedPageRecord[]): Promise<void>;
  listPages(scanId: string): Promise<ScannedPageRecord[]>;
  replaceIssues(scanId: string, issues: IssueRecord[]): Promise<void>;
  listIssues(userId: string, scanId: string): Promise<IssueRecord[]>;
  getIssue(userId: string, issueId: string): Promise<IssueRecord | null>;
  updateIssueStatus(userId: string, issueId: string, status: IssueStatus): Promise<IssueRecord | null>;
  createReport(report: StoredReport): Promise<ScanReportRecord>;
  getReport(userId: string, id: string): Promise<StoredReport | null>;
  listReports(userId: string): Promise<ReportListItem[]>;
  dashboard(userId: string): Promise<DashboardStats>;
  listVisualComparisons(userId: string): Promise<VisualComparison[]>;
  getVisualComparison(userId: string, id: string): Promise<VisualComparison | null>;
  createVisualComparison(comparison: VisualComparison): Promise<VisualComparison>;
}
