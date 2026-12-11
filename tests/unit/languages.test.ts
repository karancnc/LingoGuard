import { describe, expect, it } from "vitest";
import { languageChoices } from "@/lib/languages";

describe("language search", () => {
  it("matches languages that start with H", () => {
    const names = languageChoices("en", "H").map((language) => language.code);
    expect(names).toEqual(["he", "hi", "hu"]);
  });

  it("keeps the default language out of the target list", () => {
    expect(languageChoices("he", "H").map((language) => language.code)).toEqual(["hi", "hu"]);
  });

  it("matches a language code", () => {
    expect(languageChoices("en", "he").map((language) => language.code)).toEqual(["he"]);
  });
});
