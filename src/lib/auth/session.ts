import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { dataDir } from "@/lib/scanner/screenshot-manager";

export const SESSION_COOKIE = "lg_session";

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 14,
};

export async function sessionSecret(): Promise<string> {
  const configured = process.env.DEV_SESSION_SECRET?.trim();
  if (configured) return configured;
  const file = path.join(dataDir(), "dev-session-secret");
  try {
    const existing = (await readFile(file, "utf8")).trim();
    if (existing) return existing;
  } catch {
    // Generate a local secret the first time development auth is used.
  }
  const secret = randomBytes(32).toString("base64url");
  await mkdir(dataDir(), { recursive: true });
  await writeFile(file, secret, { flag: "wx" }).catch(async () => undefined);
  try {
    return (await readFile(file, "utf8")).trim() || secret;
  } catch {
    return secret;
  }
}

export function signSession(userId: string, secret: string): string {
  const body = Buffer.from(JSON.stringify({ uid: userId, exp: Date.now() + sessionCookieOptions.maxAge * 1000 })).toString("base64url");
  const signature = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${signature}`;
}

export function readSession(token: string, secret: string): string | null {
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as { uid?: string; exp?: number };
    if (!payload.uid || !payload.exp || payload.exp < Date.now()) return null;
    return payload.uid;
  } catch {
    return null;
  }
}
