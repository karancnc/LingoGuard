export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: "en", name: "English", nativeName: "English" },
  { code: "de", name: "German", nativeName: "Deutsch" },
  { code: "fr", name: "French", nativeName: "Français" },
  { code: "ja", name: "Japanese", nativeName: "日本語" },
  { code: "es", name: "Spanish", nativeName: "Español" },
  { code: "it", name: "Italian", nativeName: "Italiano" },
  { code: "pt", name: "Portuguese", nativeName: "Português" },
  { code: "nl", name: "Dutch", nativeName: "Nederlands" },
  { code: "pl", name: "Polish", nativeName: "Polski" },
  { code: "sv", name: "Swedish", nativeName: "Svenska" },
  { code: "da", name: "Danish", nativeName: "Dansk" },
  { code: "fi", name: "Finnish", nativeName: "Suomi" },
  { code: "no", name: "Norwegian", nativeName: "Norsk" },
  { code: "cs", name: "Czech", nativeName: "Čeština" },
  { code: "hu", name: "Hungarian", nativeName: "Magyar" },
  { code: "ro", name: "Romanian", nativeName: "Română" },
  { code: "tr", name: "Turkish", nativeName: "Türkçe" },
  { code: "ru", name: "Russian", nativeName: "Русский" },
  { code: "uk", name: "Ukrainian", nativeName: "Українська" },
  { code: "ar", name: "Arabic", nativeName: "العربية" },
  { code: "he", name: "Hebrew", nativeName: "עברית" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
  { code: "zh", name: "Chinese", nativeName: "中文" },
  { code: "ko", name: "Korean", nativeName: "한국어" },
  { code: "vi", name: "Vietnamese", nativeName: "Tiếng Việt" },
  { code: "th", name: "Thai", nativeName: "ไทย" },
  { code: "id", name: "Indonesian", nativeName: "Bahasa Indonesia" },
];

const byCode = new Map(LANGUAGES.map((language) => [language.code, language]));

export function languageName(code: string): string {
  return byCode.get(primaryLanguage(code))?.name ?? code;
}

export function primaryLanguage(code: string): string {
  return code.trim().toLowerCase().split("-")[0] ?? "";
}

export function isKnownLanguage(code: string): boolean {
  return byCode.has(primaryLanguage(code));
}

export function languageMatches(language: LanguageOption, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const name = language.name.toLowerCase();
  const code = language.code.toLowerCase();
  if (name.startsWith(needle) || code.startsWith(needle)) return true;
  return needle.length >= 2 && (name.includes(needle) || language.nativeName.toLowerCase().includes(needle));
}

export function languageChoices(source: string, query = ""): LanguageOption[] {
  return LANGUAGES
    .filter((language) => language.code !== primaryLanguage(source))
    .filter((language) => languageMatches(language, query))
    .sort((left, right) => left.name.localeCompare(right.name));
}
