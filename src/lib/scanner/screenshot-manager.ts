import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export function dataDir(): string {
  return process.env.DATA_DIR?.trim() || path.join(process.cwd(), ".data");
}

export function screenshotRoot(): string {
  return path.join(dataDir(), "screenshots");
}

export function reportRoot(): string {
  return path.join(dataDir(), "reports");
}

export function screenshotKey(userId: string, scanId: string, name: string): string {
  const hash = createHash("sha256").update(name).digest("hex").slice(0, 20);
  return `${userId}/${scanId}/${hash}.png`;
}

export function reportKey(userId: string, reportId: string, format: "csv" | "pdf"): string {
  return `${userId}/reports/${reportId}.${format}`;
}

export function resolveStoredFile(root: string, key: string): string | null {
  if (!/^[a-zA-Z0-9/_-]+\.(png|pdf|csv)$/.test(key) || key.includes("..")) return null;
  const base = path.resolve(root);
  const target = path.resolve(base, ...key.split("/"));
  if (target !== base && !target.startsWith(base + path.sep)) return null;
  return target;
}

export async function saveLocalFile(root: string, key: string, bytes: Buffer | string): Promise<string> {
  const target = resolveStoredFile(root, key);
  if (!target) throw new Error("Invalid storage path.");
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ target, bytes);
  return key;
}

export async function readLocalFile(root: string, key: string): Promise<Buffer | null> {
  const target = resolveStoredFile(root, key);
  if (!target) return null;
  try {
    return await readFile(/*turbopackIgnore: true*/ target);
  } catch {
    return null;
  }
}
