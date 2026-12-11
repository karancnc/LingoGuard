const ENTITY_MAP: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (entity, token: string) => {
      if (token.startsWith("#x") || token.startsWith("#X")) {
        return String.fromCodePoint(Number.parseInt(token.slice(2), 16));
      }
      if (token.startsWith("#")) {
        return String.fromCodePoint(Number.parseInt(token.slice(1), 10));
      }
      return ENTITY_MAP[token] ?? entity;
    });
}

export function parseSitemap(xml: string): { pageUrls: string[]; sitemapUrls: string[] } {
  const locs = [...xml.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)].map((match) => decodeXml(match[1] ?? "").trim()).filter(Boolean);
  if (/<sitemapindex[\s>]/i.test(xml)) {
    return { pageUrls: [], sitemapUrls: locs };
  }
  return { pageUrls: locs, sitemapUrls: [] };
}

export function normalizeUrl(raw: string): string {
  const url = new URL(raw);
  url.hash = "";
  if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
    url.pathname = url.pathname.slice(0, -1);
  }
  return url.toString();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function matchesExclude(url: string, patterns: string[]): boolean {
  return patterns.some((pattern) => {
    const trimmed = pattern.trim();
    if (!trimmed) return false;
    if (trimmed.includes("*")) {
      const regex = new RegExp(`^${trimmed.split("*").map(escapeRegex).join(".*")}$`, "i");
      return regex.test(url);
    }
    return url.toLowerCase().includes(trimmed.toLowerCase());
  });
}

export function dedupeUrls(urls: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const url of urls) {
    try {
      const normalized = normalizeUrl(url);
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      result.push(normalized);
    } catch {
      continue;
    }
  }
  return result;
}

export function extractLinksFromHtml(html: string, baseUrl: string): string[] {
  const links: string[] = [];
  const pattern = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;
  for (const match of html.matchAll(pattern)) {
    const href = (match[1] ?? match[2] ?? match[3] ?? "").trim();
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:") || href.toLowerCase().startsWith("javascript:")) {
      continue;
    }
    try {
      const resolved = new URL(href, baseUrl);
      if (resolved.protocol !== "http:" && resolved.protocol !== "https:") continue;
      links.push(resolved.toString());
    } catch {
      continue;
    }
  }
  return dedupeUrls(links);
}

export function sameSite(candidate: string, root: string): boolean {
  try {
    const left = new URL(candidate);
    const right = new URL(root);
    return left.hostname.toLowerCase() === right.hostname.toLowerCase() && left.protocol === right.protocol;
  } catch {
    return false;
  }
}

export interface DiscoveryInput {
  mode: "sitemap" | "manual" | "crawl";
  startUrl: string;
  sitemapUrl?: string;
  manualUrls?: string[];
  excludePatterns?: string[];
  maxPages: number;
  fetchText: (url: string) => Promise<string>;
}

export async function discoverUrls(input: DiscoveryInput): Promise<string[]> {
  const exclude = input.excludePatterns ?? [];
  const limit = Math.max(1, input.maxPages);
  let found: string[] = [];

  if (input.mode === "manual") {
    found = input.manualUrls ?? [];
  } else if (input.mode === "sitemap") {
    const sitemapUrl = input.sitemapUrl || input.startUrl;
    const xml = await input.fetchText(sitemapUrl);
    const parsed = parseSitemap(xml);
    found = parsed.pageUrls;
    if (found.length === 0 && parsed.sitemapUrls.length > 0) {
      const nested = await input.fetchText(parsed.sitemapUrls[0]);
      found = parseSitemap(nested).pageUrls;
    }
  } else {
    const queue = [input.startUrl];
    const seen = new Set<string>();
    while (queue.length > 0 && found.length < limit) {
      const current = queue.shift();
      if (!current) break;
      let normalized = current;
      try {
        normalized = normalizeUrl(current);
      } catch {
        continue;
      }
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      if (!sameSite(normalized, input.startUrl) || matchesExclude(normalized, exclude)) continue;
      found.push(normalized);
      if (found.length >= limit) break;
      try {
        const html = await input.fetchText(normalized);
        for (const link of extractLinksFromHtml(html, normalized)) {
          if (!seen.has(normalizeUrl(link)) && sameSite(link, input.startUrl)) queue.push(link);
        }
      } catch {
        continue;
      }
    }
  }

  return dedupeUrls(found)
    .filter((url) => sameSite(url, input.startUrl) && !matchesExclude(url, exclude))
    .slice(0, limit);
}
