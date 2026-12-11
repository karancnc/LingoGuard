import type { ProjectSettings, UrlStrategy } from "@/lib/domain";

export function suggestLanguageBase(siteUrl: string, language: string, strategy: UrlStrategy): string {
  const url = new URL(siteUrl);
  if (strategy === "subdomain") {
    const host = url.hostname.replace(/^[a-z]{2}\./i, "");
    url.hostname = `${language}.${host}`;
    return url.toString();
  }
  if (strategy === "query") {
    url.searchParams.set("lang", language);
    return url.toString();
  }
  const path = url.pathname.replace(/\/$/, "");
  url.pathname = `${path}/${language}/`;
  return url.toString();
}

export function mapBetweenBases(sourceUrl: string, sourceBase: string, targetBase: string): string {
  const source = new URL(sourceUrl);
  const base = new URL(sourceBase);
  const target = new URL(targetBase);
  const basePath = base.pathname.replace(/\/$/, "");
  let relative = source.pathname;
  if (basePath && (relative === basePath || relative.startsWith(`${basePath}/`))) {
    relative = relative.slice(basePath.length) || "/";
  }
  if (!relative.startsWith("/")) relative = `/${relative}`;
  const targetPath = target.pathname.replace(/\/$/, "");
  const combined = `${targetPath}${relative === "/" ? "/" : relative}`.replace(/\/{2,}/g, "/");
  const next = new URL(target.origin);
  next.pathname = combined || "/";
  next.search = target.search || source.search;
  return next.toString();
}

export function mapUrlToLanguage(
  sourceUrl: string,
  sourceLanguage: string,
  targetLanguage: string,
  settings: Pick<ProjectSettings, "urlStrategy" | "languageBases">,
  sourceBase: string,
): string {
  const targetBase = settings.languageBases[targetLanguage];
  if (targetBase) return mapBetweenBases(sourceUrl, sourceBase, targetBase);

  if (settings.urlStrategy === "query") {
    const url = new URL(sourceUrl);
    url.searchParams.set("lang", targetLanguage);
    return url.toString();
  }

  if (settings.urlStrategy === "subdomain") {
    const url = new URL(sourceUrl);
    const host = url.hostname.replace(new RegExp(`^${sourceLanguage}\\.`, "i"), "");
    url.hostname = `${targetLanguage}.${host}`;
    return url.toString();
  }

  const url = new URL(sourceUrl);
  const parts = url.pathname.split("/");
  const index = parts.findIndex((part) => part.toLowerCase() === sourceLanguage.toLowerCase());
  if (index >= 0) parts[index] = targetLanguage;
  else parts.splice(1, 0, targetLanguage);
  url.pathname = parts.join("/") || "/";
  return url.toString();
}

export function sourceBaseFor(settings: ProjectSettings, sourceLanguage: string, fallback: string): string {
  return settings.languageBases[sourceLanguage] || fallback;
}
