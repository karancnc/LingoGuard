import type { ProjectSettings, ViewportName } from "@/lib/domain";

export const FLUID_WIDTH_MIN = 320;
export const FLUID_WIDTH_MAX = 768;
export const FLUID_HEIGHT = 700;
export const DEFAULT_FLUID_WIDTH = 375;

export const VIEWPORTS: Record<ViewportName, { width: number; height: number; label: string }> = {
  w1920: { width: 1920, height: 900, label: "1920 × 900" },
  w1600: { width: 1600, height: 770, label: "1600 × 770" },
  desktop: { width: 1440, height: 900, label: "Desktop" },
  w1400: { width: 1400, height: 770, label: "1400 × 770" },
  w1366: { width: 1366, height: 640, label: "1366 × 640" },
  w1280: { width: 1280, height: 640, label: "1280 × 640" },
  w1024: { width: 1024, height: 768, label: "1024 × 768" },
  tablet: { width: 768, height: 1024, label: "Tablet" },
  mobile: { width: 375, height: 812, label: "Mobile" },
  fluid700: { width: DEFAULT_FLUID_WIDTH, height: FLUID_HEIGHT, label: "320–768 × 700" },
};

export function clampFluidWidth(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return DEFAULT_FLUID_WIDTH;
  return Math.min(FLUID_WIDTH_MAX, Math.max(FLUID_WIDTH_MIN, Math.round(value)));
}

export function viewportSize(name: ViewportName, fluidWidth?: number): { width: number; height: number } {
  if (name === "fluid700") return { width: clampFluidWidth(fluidWidth), height: FLUID_HEIGHT };
  const size = VIEWPORTS[name];
  return { width: size.width, height: size.height };
}

export function formatViewport(name: ViewportName, fluidWidth?: number | null): string {
  const size = viewportSize(name, fluidWidth ?? undefined);
  if (name === "fluid700") return `${size.width} × ${size.height}`;
  if (name === "desktop" || name === "tablet" || name === "mobile") return `${VIEWPORTS[name].label} · ${size.width} × ${size.height}`;
  return `${size.width} × ${size.height}`;
}

export const DEFAULT_TECHNICAL_TERMS = [
  "API",
  "URL",
  "HTML",
  "CSS",
  "JSON",
  "PDF",
  "SEO",
  "OK",
  "ID",
  "SKU",
  "UX",
  "UI",
  "HTTP",
  "HTTPS",
  "SSL",
  "GTM",
  "CDN",
];

export const DEFAULT_PROJECT_SETTINGS: ProjectSettings = {
  urlStrategy: "prefix",
  languageBases: {},
  excludePatterns: [],
  brandTerms: [],
  technicalTerms: [],
  maxPages: 10,
};

export const CATEGORY_LABELS: Record<string, string> = {
  missing_translation: "Missing translation",
  untranslated_text: "Untranslated text",
  text_overflow: "Text overflow",
  layout_mismatch: "Layout mismatch",
  broken_link: "Broken link",
  missing_metadata: "Missing metadata",
  terminology_inconsistency: "Terminology inconsistency",
  language_navigation: "Language navigation",
};

export const SEVERITY_WEIGHTS = {
  critical: 15,
  high: 8,
  medium: 4,
  low: 1,
} as const;
