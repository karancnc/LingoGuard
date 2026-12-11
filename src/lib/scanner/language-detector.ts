import { primaryLanguage } from "@/lib/languages";

export type LanguageSource = "configured" | "html" | "url" | "hreflang" | "unknown";

export interface LanguageDetection {
  language: string;
  source: LanguageSource;
}

const PATH_LANG = /(?:^|\/)([a-z]{2})(?:-[a-z]{2})?(?=\/|$)/i;

export function detectLanguage(input: {
  configuredLanguage?: string | null;
  htmlLang?: string | null;
  url?: string | null;
  hreflangSelf?: string | null;
}): LanguageDetection {
  if (input.configuredLanguage?.trim()) {
    return { language: primaryLanguage(input.configuredLanguage), source: "configured" };
  }
  if (input.htmlLang?.trim()) {
    return { language: primaryLanguage(input.htmlLang), source: "html" };
  }
  if (input.url) {
    try {
      const pathname = new URL(input.url).pathname;
      const match = PATH_LANG.exec(pathname);
      if (match?.[1]) return { language: primaryLanguage(match[1]), source: "url" };
    } catch {
      const match = PATH_LANG.exec(input.url);
      if (match?.[1]) return { language: primaryLanguage(match[1]), source: "url" };
    }
  }
  if (input.hreflangSelf?.trim()) {
    return { language: primaryLanguage(input.hreflangSelf), source: "hreflang" };
  }
  return { language: "", source: "unknown" };
}
