import { describe, expect, it } from "vitest";
import { filterAiFindings, parseAiResponse } from "@/lib/ai/schemas";

describe("AI output validation", () => {
  it("accepts schema-valid findings that quote extracted text", () => {
    const raw = JSON.stringify({
      findings: [{
        category: "missing_translation",
        severity: "high",
        sourceText: "Add to cart",
        targetText: "",
        explanation: "The target page contains an empty button label.",
        suggestedFix: "Provide the correct localized button text.",
        confidence: 0.95,
      }],
    });
    const findings = filterAiFindings(parseAiResponse(raw), ["Add to cart", "Welcome to our store"]);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.confidence).toBe(0.95);
  });

  it("rejects invented text and malformed payloads", () => {
    const invented = parseAiResponse(JSON.stringify({
      findings: [{
        category: "untranslated_text",
        severity: "low",
        sourceText: "A sentence nobody extracted",
        targetText: "Another invented sentence",
        explanation: "This was not on the page.",
        suggestedFix: "Ignore it.",
        confidence: 0.4,
      }],
    }));
    expect(filterAiFindings(invented, ["Add to cart"])).toHaveLength(0);
    expect(() => parseAiResponse('{"findings":[{"category":"nope"}]}')).toThrow(/schema/i);
  });
});
