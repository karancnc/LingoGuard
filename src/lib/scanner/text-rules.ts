import { DEFAULT_TECHNICAL_TERMS } from "@/lib/constants";

const ENGLISH_FUNCTION_WORDS = new Set([
  "the",
  "and",
  "of",
  "to",
  "for",
  "your",
  "our",
  "with",
  "this",
  "that",
  "from",
  "you",
  "we",
  "are",
  "is",
  "on",
  "in",
  "a",
  "an",
]);

export function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function wordCount(value: string): number {
  const text = normalizeText(value);
  if (!text) return 0;
  return text.split(" ").length;
}

export function isIgnorableText(value: string, brandTerms: string[] = [], technicalTerms: string[] = []): boolean {
  const text = normalizeText(value);
  if (!text) return true;
  if (text.length <= 1) return true;
  if (/^https?:\/\//i.test(text)) return true;
  if (/^[\d\s.,:%$€£¥+\-/]+$/.test(text)) return true;
  if (/^[A-Z0-9][A-Z0-9_-]{1,}$/.test(text) && /\d/.test(text)) return true;
  const lower = text.toLowerCase();
  const brands = [...brandTerms, ...technicalTerms, ...DEFAULT_TECHNICAL_TERMS];
  return brands.some((term) => term.trim().toLowerCase() === lower);
}

export function looksLikeEnglishPhrase(value: string): boolean {
  const words = normalizeText(value).toLowerCase().split(" ").filter(Boolean);
  if (words.length < 3) return false;
  const hits = words.filter((word) => ENGLISH_FUNCTION_WORDS.has(word.replace(/[^a-z]/g, "")));
  return hits.length >= 2;
}

export function sameText(left: string, right: string): boolean {
  return normalizeText(left).toLocaleLowerCase() === normalizeText(right).toLocaleLowerCase();
}
