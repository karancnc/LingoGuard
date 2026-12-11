import { z } from "zod";
import { DEFAULT_PROJECT_SETTINGS } from "@/lib/constants";
import {
  DISCOVERY_MODES,
  ISSUE_STATUSES,
  URL_STRATEGIES,
  VIEWPORT_NAMES,
} from "@/lib/domain";

export const httpUrl = z
  .string()
  .trim()
  .min(1)
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }, "Enter an http or https URL.");

export const projectSettingsSchema = z.object({
  urlStrategy: z.enum(URL_STRATEGIES).default(DEFAULT_PROJECT_SETTINGS.urlStrategy),
  languageBases: z.record(z.string().trim().min(2).max(12), httpUrl).default({}),
  excludePatterns: z.array(z.string().trim().min(1).max(200)).max(50).default([]),
  brandTerms: z.array(z.string().trim().min(1).max(80)).max(100).default([]),
  technicalTerms: z.array(z.string().trim().min(1).max(80)).max(100).default([]),
  maxPages: z.number().int().min(1).max(100).default(DEFAULT_PROJECT_SETTINGS.maxPages),
});

export const projectInputSchema = z
  .object({
    name: z.string().trim().min(1, "Project name is required.").max(120),
    websiteName: z.string().trim().max(120).optional().default(""),
    baseUrl: httpUrl,
    sourceLanguage: z.string().trim().min(2).max(12),
    targetLanguages: z.array(z.string().trim().min(2).max(12)).min(1).max(12),
    sitemapUrl: z.union([httpUrl, z.literal("")]).optional().default(""),
    settings: projectSettingsSchema.optional(),
  })
  .superRefine((value, ctx) => {
    if (!value.sourceLanguage || !value.targetLanguages) return;
    const source = value.sourceLanguage.toLowerCase();
    if (value.targetLanguages.map((language) => language.toLowerCase()).includes(source)) {
      ctx.addIssue({
        code: "custom",
        path: ["targetLanguages"],
        message: "Target languages must be different from the source language.",
      });
    }
    const unique = new Set(value.targetLanguages.map((language) => language.toLowerCase()));
    if (unique.size !== value.targetLanguages.length) {
      ctx.addIssue({
        code: "custom",
        path: ["targetLanguages"],
        message: "Target languages must be unique.",
      });
    }
  });

export const projectPatchSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  websiteName: z.string().trim().max(120).optional(),
  baseUrl: httpUrl.optional(),
  sourceLanguage: z.string().trim().min(2).max(12).optional(),
  targetLanguages: z.array(z.string().trim().min(2).max(12)).min(1).max(12).optional(),
  sitemapUrl: z.union([httpUrl, z.literal("")]).optional(),
  settings: projectSettingsSchema.optional(),
});

export const scanInputSchema = z
  .object({
    projectId: z.uuid(),
    discoveryMode: z.enum(DISCOVERY_MODES),
    sitemapUrl: z.union([httpUrl, z.literal("")]).optional().default(""),
    manualUrls: z.array(httpUrl).max(100).optional().default([]),
    excludePatterns: z.array(z.string().trim().min(1).max(200)).max(50).optional().default([]),
    maxPages: z.number().int().min(1).max(100).optional(),
    viewports: z.array(z.enum(VIEWPORT_NAMES)).min(1).max(VIEWPORT_NAMES.length),
    fluidWidth: z.number().int().min(320).max(768).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.discoveryMode === "manual" && value.manualUrls.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["manualUrls"],
        message: "Add at least one URL to scan.",
      });
    }
    if (value.discoveryMode === "sitemap" && !value.sitemapUrl) {
      ctx.addIssue({
        code: "custom",
        path: ["sitemapUrl"],
        message: "A sitemap URL is required for sitemap discovery.",
      });
    }
  });

export const issueStatusSchema = z.object({
  status: z.enum(ISSUE_STATUSES),
});

export const reportInputSchema = z.object({
  format: z.enum(["csv", "pdf"]),
});

export const signupSchema = z.object({
  fullName: z.string().trim().min(1, "Name is required.").max(120),
  email: z.email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters.").max(200),
});

export const loginSchema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Password is required.").max(200),
});

export const forgotPasswordSchema = z.object({
  email: z.email("Enter a valid email address."),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(8, "Use at least 8 characters.").max(200),
  token: z.string().min(10).optional(),
});

export function formatZodError(error: z.ZodError): string {
  return error.issues.map((issue) => {
    const path = issue.path.join(".");
    return path ? `${path}: ${issue.message}` : issue.message;
  }).join(" ");
}

export type ProjectInput = z.infer<typeof projectInputSchema>;
export type ScanInput = z.infer<typeof scanInputSchema>;
