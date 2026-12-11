import { UrlGuardError, validateScanUrl, type DnsLookup } from "@/lib/security/url-guard";

export interface SafeResponse {
  status: number;
  text: string;
  finalUrl: string;
}

export async function safeFetch(
  rawUrl: string,
  options: { allowLocalhost?: boolean; timeoutMs?: number; lookup?: DnsLookup; maxBytes?: number } = {},
): Promise<SafeResponse> {
  let current = rawUrl;
  for (let hop = 0; hop < 5; hop += 1) {
    const url = await validateScanUrl(current, options);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 15_000);
    try {
      const response = await fetch(url, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: { accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "user-agent": "LingoGuardAI/0.1" },
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) return { status: response.status, text: "", finalUrl: url.toString() };
        current = new URL(location, url).toString();
        continue;
      }
      const text = await readLimited(response, options.maxBytes ?? 1_000_000);
      return { status: response.status, text, finalUrl: url.toString() };
    } catch (error) {
      if (error instanceof UrlGuardError) throw error;
      const aborted = error instanceof Error && error.name === "AbortError";
      throw new UrlGuardError(aborted ? "The request timed out." : "The URL could not be fetched.");
    } finally {
      clearTimeout(timer);
    }
  }
  throw new UrlGuardError("The URL redirected too many times.");
}

async function readLimited(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  while (received < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    chunks.push(value);
  }
  await reader.cancel().catch(() => undefined);
  const merged = new Uint8Array(Math.min(received, maxBytes));
  let offset = 0;
  for (const chunk of chunks) {
    const slice = chunk.subarray(0, Math.max(0, merged.length - offset));
    merged.set(slice, offset);
    offset += slice.length;
    if (offset >= merged.length) break;
  }
  return new TextDecoder().decode(merged);
}
