import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "@/lib/auth/passwords";
import { createLocalStore } from "@/lib/db/local-store";
import type { DataStore } from "@/lib/db/types";
import { parseFigmaDesignUrl } from "@/lib/figma/parse-url";
import { resetRateLimits } from "@/lib/security/rate-limit";
import { ServiceError } from "@/lib/services/errors";
import { createVisualComparisonForUser } from "@/lib/services/visual-comparisons";

const lookup = async () => [{ address: "93.184.216.34", family: 4 }];
const figmaUrl = "https://www.figma.com/design/AbCdEfGhIjKlMnOpQrSt/Homepage?node-id=10-20&t=share";
let directory = "";
let store: DataStore;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "lingoguard-visual-"));
  process.env.DATA_DIR = directory;
  delete process.env.SCAN_ALLOW_LOCALHOST;
  store = createLocalStore(directory);
  resetRateLimits();
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

describe("Figma design URLs", () => {
  it("reads the file key and converts a hyphenated node id", () => {
    expect(parseFigmaDesignUrl(figmaUrl)).toMatchObject({
      fileKey: "AbCdEfGhIjKlMnOpQrSt",
      nodeId: "10:20",
    });
  });

  it("uses the branch file key and an explicit node id", () => {
    const parsed = parseFigmaDesignUrl(
      "https://figma.com/design/AbCdEfGhIjKlMnOpQrSt/branch/ZyXwVuTsRqPoNmLkJiHg/Homepage",
      "8-2",
    );
    expect(parsed.fileKey).toBe("ZyXwVuTsRqPoNmLkJiHg");
    expect(parsed.nodeId).toBe("8:2");
  });

  it("rejects links that are not a Figma design frame", () => {
    expect(() => parseFigmaDesignUrl("http://www.figma.com/design/AbCdEfGhIjKlMnOpQrSt/Home?node-id=1-2")).toThrow(/https/);
    expect(() => parseFigmaDesignUrl("https://example.com/design/AbCdEfGhIjKlMnOpQrSt/Home?node-id=1-2")).toThrow(/figma.com/);
    expect(() => parseFigmaDesignUrl("https://www.figma.com/community/file/AbCdEfGhIjKlMnOpQrSt/Home")).toThrow(/Community/);
    expect(() => parseFigmaDesignUrl(figmaUrl, "frame")).toThrow(/Node ID/);
    expect(() => parseFigmaDesignUrl("https://www.figma.com/design/AbCdEfGhIjKlMnOpQrSt/Homepage")).toThrow(/node-id/);
  });
});

describe("visual comparison requests", () => {
  it("saves a request for the signed-in user and hides it from others", async () => {
    const alice = await store.createUser({ email: "alice-visual@example.com", fullName: "Alice", passwordHash: await hashPassword("password123") });
    const bob = await store.createUser({ email: "bob-visual@example.com", fullName: "Bob", passwordHash: await hashPassword("password123") });
    const saved = await createVisualComparisonForUser(alice.id, {
      figmaUrl,
      websiteUrl: "https://example.com/pricing",
      viewports: ["mobile", "desktop"],
    }, store, { lookup });
    expect(saved.status).toBe("saved");
    expect(saved.fileKey).toBe("AbCdEfGhIjKlMnOpQrSt");
    expect(saved.nodeId).toBe("10:20");
    expect(saved.websiteUrl).toBe("https://example.com/pricing");
    expect(saved.viewports).toEqual(["desktop", "mobile"]);
    expect(saved.fluidWidth).toBeNull();
    expect(await store.getVisualComparison(bob.id, saved.id)).toBeNull();
    expect((await store.listVisualComparisons(alice.id)).map((item) => item.id)).toEqual([saved.id]);
  });

  it("rejects a private website before saving", async () => {
    const alice = await store.createUser({ email: "alice-private@example.com", fullName: "Alice", passwordHash: await hashPassword("password123") });
    await expect(createVisualComparisonForUser(alice.id, {
      figmaUrl,
      websiteUrl: "http://127.0.0.1:3000",
      viewports: ["desktop"],
    }, store, { lookup })).rejects.toBeInstanceOf(ServiceError);
    expect(await store.listVisualComparisons(alice.id)).toEqual([]);
  });

  it("stores the added viewport sizes and a width inside 320 to 768", async () => {
    const alice = await store.createUser({ email: "alice-sizes@example.com", fullName: "Alice", passwordHash: await hashPassword("password123") });
    const saved = await createVisualComparisonForUser(alice.id, {
      figmaUrl,
      websiteUrl: "https://example.com",
      viewports: ["fluid700", "w1920", "w1366"],
      fluidWidth: 480,
    }, store, { lookup });
    expect(saved.viewports).toEqual(["w1920", "w1366", "fluid700"]);
    expect(saved.fluidWidth).toBe(480);
    await expect(createVisualComparisonForUser(alice.id, {
      figmaUrl,
      websiteUrl: "https://example.com",
      viewports: ["fluid700"],
      fluidWidth: 200,
    }, store, { lookup })).rejects.toBeInstanceOf(ServiceError);
  });
});
