import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "@/lib/auth/passwords";
import { createLocalStore } from "@/lib/db/local-store";
import type { DataStore } from "@/lib/db/types";
import { resetRateLimits } from "@/lib/security/rate-limit";
import { ServiceError } from "@/lib/services/errors";
import { updateIssueForUser } from "@/lib/services/issues";
import { createProjectForUser, createScanForUser } from "@/lib/services/projects";

const lookup = async () => [{ address: "93.184.216.34", family: 4 }];
let directory = "";
let store: DataStore;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "lingoguard-"));
  process.env.DATA_DIR = directory;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.SCAN_ALLOW_LOCALHOST;
  store = createLocalStore(directory);
  resetRateLimits();
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

async function account(email: string) {
  return store.createUser({ email, fullName: email, passwordHash: await hashPassword("password123") });
}

describe("project authorization and scan creation", () => {
  it("hides another user's project and issue updates", async () => {
    const alice = await account("alice@example.com");
    const bob = await account("bob@example.com");
    const project = await createProjectForUser(alice.id, {
      name: "Shop",
      websiteName: "Northwind",
      baseUrl: "https://example.com",
      sourceLanguage: "en",
      targetLanguages: ["de"],
    }, store, { lookup });
    expect(await store.getProject(bob.id, project.id)).toBeNull();
    const scan = await createScanForUser(alice.id, {
      projectId: project.id,
      discoveryMode: "crawl",
      viewports: ["desktop"],
    }, store, { lookup });
    const issueId = "11111111-1111-4111-8111-111111111111";
    await store.replaceIssues(scan.id, [{
      id: issueId,
      scanId: scan.id,
      pageId: null,
      category: "missing_translation",
      severity: "high",
      status: "open",
      language: "de",
      elementSelector: "#add-to-cart",
      sourceText: "Add to cart",
      targetText: "",
      title: "Translation is empty",
      description: "Empty button.",
      evidence: {},
      screenshotUrl: null,
      aiRecommendation: null,
      confidence: 0.9,
      createdAt: new Date().toISOString(),
    }]);
    expect(await updateIssueForUser(bob.id, issueId, { status: "fixed" }, store)).toBeNull();
    expect((await updateIssueForUser(alice.id, issueId, { status: "fixed" }, store))?.status).toBe("fixed");
    await expect(updateIssueForUser(alice.id, issueId, { status: "closed" }, store)).rejects.toBeInstanceOf(ServiceError);
  });

  it("creates a pending scan and rejects a private target", async () => {
    const alice = await account("alice2@example.com");
    const project = await createProjectForUser(alice.id, {
      name: "Shop",
      baseUrl: "https://example.com",
      sourceLanguage: "en",
      targetLanguages: ["de", "fr"],
      settings: { urlStrategy: "prefix", languageBases: {}, excludePatterns: [], brandTerms: [], technicalTerms: [], maxPages: 10 },
    }, store, { lookup });
    const scan = await createScanForUser(alice.id, {
      projectId: project.id,
      discoveryMode: "manual",
      manualUrls: ["https://example.com/en"],
      viewports: ["desktop", "mobile"],
      maxPages: 5,
    }, store, { lookup });
    expect(scan.status).toBe("pending");
    expect(scan.userId).toBe(alice.id);
    expect(scan.config.languageBases.de).toContain("/de");
    await expect(createScanForUser(alice.id, {
      projectId: project.id,
      discoveryMode: "manual",
      manualUrls: ["http://127.0.0.1/secret"],
      viewports: ["desktop"],
    }, store, { lookup })).rejects.toThrow(/Local|private/i);
  });
});
