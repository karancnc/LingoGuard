import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export interface ResolvedAddress {
  address: string;
  family: number;
}

export type DnsLookup = (hostname: string) => Promise<ResolvedAddress[]>;

export class UrlGuardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UrlGuardError";
  }
}

const BLOCKED_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata.internal",
  "instance-data",
]);

export async function defaultLookup(hostname: string): Promise<ResolvedAddress[]> {
  const records = await lookup(hostname, { all: true, verbatim: true });
  return records.map((record) => ({ address: record.address, family: record.family }));
}

export function isPrivateIp(ip: string): boolean {
  const normalized = ip.toLowerCase().startsWith("::ffff:") ? ip.slice(7) : ip;
  if (normalized.includes(":")) {
    const lower = normalized.toLowerCase();
    if (lower === "::1" || lower === "::") return true;
    const first = lower.split(":")[0] ?? "";
    const head = Number.parseInt(first || "0", 16);
    if (Number.isFinite(head)) {
      if ((head & 0xfe00) === 0xfc00) return true;
      if ((head & 0xffc0) === 0xfe80) return true;
      if ((head & 0xff00) === 0xff00) return true;
    }
    return false;
  }

  const parts = normalized.split(".").map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return true;
  }
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a >= 224) return true;
  return false;
}

function isLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.+$/, "");
  if (BLOCKED_HOSTS.has(host)) return true;
  if (host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return true;
  return false;
}

export interface ValidateUrlOptions {
  allowLocalhost?: boolean;
  lookup?: DnsLookup;
}

export async function validateScanUrl(raw: string, options: ValidateUrlOptions = {}): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new UrlGuardError("Enter a valid http or https URL.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new UrlGuardError("Only http and https URLs can be scanned.");
  }
  if (url.username || url.password) {
    throw new UrlGuardError("URLs with embedded credentials are not allowed.");
  }

  const hostname = url.hostname.toLowerCase().replace(/\.+$/, "");
  const localTarget = isLocalHostname(hostname) || (isIP(hostname) !== 0 && isPrivateIp(hostname));
  if (localTarget && !options.allowLocalhost) {
    throw new UrlGuardError("Local and private network addresses cannot be scanned.");
  }
  if (isIP(hostname) !== 0 && isPrivateIp(hostname) && !options.allowLocalhost) {
    throw new UrlGuardError("Private IP addresses cannot be scanned.");
  }
  if (isIP(hostname) !== 0 && !isPrivateIp(hostname)) {
    return url;
  }
  if (localTarget && options.allowLocalhost) {
    return url;
  }

  const resolve = options.lookup ?? defaultLookup;
  let addresses: ResolvedAddress[];
  try {
    addresses = await resolve(hostname);
  } catch {
    throw new UrlGuardError("The hostname could not be resolved.");
  }
  if (addresses.length === 0) {
    throw new UrlGuardError("The hostname could not be resolved.");
  }
  if (addresses.some((address) => isPrivateIp(address.address))) {
    throw new UrlGuardError("The hostname resolves to a private or metadata address.");
  }
  return url;
}

export async function isUrlAllowed(raw: string, options: ValidateUrlOptions = {}): Promise<{ ok: true; url: URL } | { ok: false; reason: string }> {
  try {
    const url = await validateScanUrl(raw, options);
    return { ok: true, url };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : "URL blocked." };
  }
}
