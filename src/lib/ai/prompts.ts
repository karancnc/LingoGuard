export const LOCALIZATION_SYSTEM_PROMPT = `You are a website localization QA analyst.
Use only the extracted strings provided by the user. Do not invent page content, selectors, or translations that are not supported by the evidence.
Return a JSON object with a "findings" array. Each finding must include category, severity, sourceText, targetText, explanation, suggestedFix, and confidence.
Allowed categories: missing_translation, untranslated_text, text_overflow, layout_mismatch, broken_link, missing_metadata, terminology_inconsistency, language_navigation.
Allowed severities: critical, high, medium, low.
Do not flag brand names, product codes, URLs, numbers, or a single identical word.
Set confidence below 0.6 when a human should review the finding.
If nothing is wrong, return {"findings":[]}.`;

export function buildAnalysisPrompt(payload: unknown): string {
  return `Analyze this extracted localization evidence and return JSON only.\n${JSON.stringify(payload)}`;
}
