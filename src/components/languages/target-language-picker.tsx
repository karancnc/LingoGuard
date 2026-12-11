"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { LANGUAGES, languageChoices, languageMatches, languageName, primaryLanguage } from "@/lib/languages";

export function TargetLanguagePicker({ source, targets, onToggle }: { source: string; targets: string[]; onToggle: (code: string) => void }) {
  const [query, setQuery] = useState("");
  const choices = useMemo(() => languageChoices(source, query), [source, query]);
  const sourceOption = LANGUAGES.find((language) => language.code === primaryLanguage(source));
  const showSource = Boolean(query.trim() && sourceOption && languageMatches(sourceOption, query));

  return (
    <div className="space-y-2">
      <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name, for example Hebrew" />
      <div className="flex flex-wrap gap-2">
        {showSource && sourceOption ? (
          <span className="flex items-center gap-2 rounded-full border border-border bg-muted px-3 py-1.5 text-sm text-muted-foreground">
            <input type="checkbox" checked disabled aria-label={`${sourceOption.name} is the default language`} />
            {sourceOption.name}
            <span>{sourceOption.code}</span>
            <span>default language</span>
          </span>
        ) : null}
        {choices.map((language) => (
          <label key={language.code} className="flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm">
            <input type="checkbox" checked={targets.includes(language.code)} onChange={() => onToggle(language.code)} />
            {language.name}
            <span className="text-muted-foreground">{language.code}</span>
          </label>
        ))}
      </div>
      {showSource && sourceOption ? <p className="text-sm text-muted-foreground">{languageName(sourceOption.code)} is the default language, so it is not listed as a target. Change the default language to scan it as a target.</p> : null}
      {choices.length === 0 && !showSource ? <p className="text-sm text-muted-foreground">No language matches that search.</p> : null}
    </div>
  );
}
