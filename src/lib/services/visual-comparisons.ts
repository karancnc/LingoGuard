import { randomUUID } from "node:crypto";
import { clampFluidWidth } from "@/lib/constants";
import { allowLocalhostScans } from "@/lib/config";
import { VIEWPORT_NAMES, type VisualComparison } from "@/lib/domain";
import type { DataStore } from "@/lib/db/types";
import { FigmaUrlError, parseFigmaDesignUrl } from "@/lib/figma/parse-url";
import { rateLimit } from "@/lib/security/rate-limit";
import { validateScanUrl, type DnsLookup } from "@/lib/security/url-guard";
import { ServiceError } from "@/lib/services/errors";
import { formatZodError } from "@/lib/validations/schemas";
import { visualComparisonInputSchema } from "@/lib/validations/visual-comparison";

const SAVED_LIMIT = 50;

interface ServiceOptions {
  lookup?: DnsLookup;
  allowLocalhost?: boolean;
}

export async function listVisualComparisonsForUser(userId: string, store: DataStore): Promise<VisualComparison[]> {
  return store.listVisualComparisons(userId);
}

export async function createVisualComparisonForUser(userId: string, input: unknown, store: DataStore, options?: ServiceOptions): Promise<VisualComparison> {
  if (!rateLimit(`visual:${userId}`, 20, 60 * 60 * 1000)) {
    throw new ServiceError("Comparison limit reached. Try again in an hour.", 429);
  }
  const parsed = visualComparisonInputSchema.safeParse(input);
  if (!parsed.success) throw new ServiceError(formatZodError(parsed.error), 400);

  let design;
  try {
    design = parseFigmaDesignUrl(parsed.data.figmaUrl, parsed.data.nodeId);
  } catch (error) {
    if (error instanceof FigmaUrlError) throw new ServiceError(error.message, 400);
    throw error;
  }

  let website: URL;
  try {
    website = await validateScanUrl(parsed.data.websiteUrl, {
      lookup: options?.lookup,
      allowLocalhost: options?.allowLocalhost ?? allowLocalhostScans(),
    });
  } catch (error) {
    throw new ServiceError(`Website URL: ${error instanceof Error ? error.message : "Invalid URL."}`, 400);
  }

  const existing = await store.listVisualComparisons(userId);
  if (existing.length >= SAVED_LIMIT) {
    throw new ServiceError("You can save 50 visual comparison requests. This page does not delete them yet.", 429);
  }

  const selected = new Set(parsed.data.viewports);
  const viewports = VIEWPORT_NAMES.filter((viewport) => selected.has(viewport));
  return store.createVisualComparison({
    id: randomUUID(),
    userId,
    figmaUrl: design.figmaUrl,
    fileKey: design.fileKey,
    nodeId: design.nodeId,
    websiteUrl: website.href,
    viewports,
    fluidWidth: viewports.includes("fluid700") ? clampFluidWidth(parsed.data.fluidWidth) : null,
    status: "saved",
    createdAt: new Date().toISOString(),
  });
}
