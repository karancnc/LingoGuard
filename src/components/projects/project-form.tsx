"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { TargetLanguagePicker } from "@/components/languages/target-language-picker";
import { LANGUAGES, languageName } from "@/lib/languages";
import { suggestLanguageBase } from "@/lib/scanner/url-mapping";
import type { Project, UrlStrategy } from "@/lib/domain";

export function ProjectForm({ project }: { project?: Project }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [source, setSource] = useState(project?.sourceLanguage ?? "en");
  const [targets, setTargets] = useState<string[]>(project?.targetLanguages ?? ["de", "fr", "ja"]);
  const [strategy, setStrategy] = useState<UrlStrategy>(project?.settings.urlStrategy ?? "prefix");
  const [baseUrl, setBaseUrl] = useState(project?.baseUrl ?? "https://example.com");
  const [bases, setBases] = useState<Record<string, string>>(project?.settings.languageBases ?? {});

  const languages = useMemo(() => [source, ...targets.filter((language) => language !== source)], [source, targets]);

  function toggle(code: string) {
    setTargets((current) => current.includes(code) ? current.filter((item) => item !== code) : [...current, code]);
  }

  function fillBases() {
    const next: Record<string, string> = {};
    for (const language of languages) {
      next[language] = bases[language] || suggestLanguageBase(baseUrl || "https://example.com", language, strategy === "custom" ? "prefix" : strategy);
    }
    setBases(next);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const targetLanguages = targets.filter((language) => language !== source);
    if (targetLanguages.length === 0) {
      toast.error("Choose a target language that is different from the source language.");
      return;
    }
    const payload = {
      name: String(form.get("name") ?? ""),
      websiteName: String(form.get("websiteName") ?? ""),
      baseUrl,
      sourceLanguage: source,
      targetLanguages,
      sitemapUrl: String(form.get("sitemapUrl") ?? ""),
      settings: {
        urlStrategy: strategy,
        languageBases: Object.fromEntries(Object.entries(bases).filter(([, url]) => url.trim())),
        excludePatterns: String(form.get("excludePatterns") ?? "").split("\n").map((item) => item.trim()).filter(Boolean),
        brandTerms: String(form.get("brandTerms") ?? "").split(",").map((item) => item.trim()).filter(Boolean),
        technicalTerms: String(form.get("technicalTerms") ?? "").split(",").map((item) => item.trim()).filter(Boolean),
        maxPages: Number(form.get("maxPages") ?? 10),
      },
    };
    setPending(true);
    const response = await fetch(project ? `/api/projects/${project.id}` : "/api/projects", {
      method: project ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      toast.error(data.error ?? "Could not save the project.");
      return;
    }
    toast.success(project ? "Project updated." : "Project created.");
    router.push(`/dashboard/projects/${data.project.id}`);
    router.refresh();
  }

  return (
    <form className="grid max-w-3xl gap-4" onSubmit={onSubmit}>
      <Field label="Project name" name="name" defaultValue={project?.name ?? "My Ecommerce Website"} />
      <Field label="Website name" name="websiteName" defaultValue={project?.websiteName ?? "Northwind"} />
      <div className="space-y-1.5">
        <Label htmlFor="baseUrl">Base website URL</Label>
        <Input id="baseUrl" value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Default language</Label>
          <Select value={source} onChange={(event) => { const next = event.target.value; setSource(next); setTargets((current) => current.filter((language) => language !== next)); }}>
            {LANGUAGES.map((language) => <option key={language.code} value={language.code}>{language.name}</option>)}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>URL structure</Label>
          <Select value={strategy} onChange={(event) => setStrategy(event.target.value as UrlStrategy)}>
            <option value="prefix">Path prefix</option>
            <option value="subdomain">Subdomain</option>
            <option value="query">Query parameter</option>
            <option value="custom">Custom URL per language</option>
          </Select>
        </div>
      </div>
      <fieldset>
        <legend className="text-sm font-medium">Target languages</legend>
        <div className="mt-2">
          <TargetLanguagePicker source={source} targets={targets} onToggle={toggle} />
        </div>
      </fieldset>
      <div className="rounded-2xl border border-border p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium">Language URLs</p>
          <Button type="button" variant="outline" size="sm" onClick={fillBases}>Suggest URLs</Button>
        </div>
        <div className="mt-3 grid gap-3">
          {languages.map((language) => (
            <label key={language} className="grid gap-1 text-sm">
              {languageName(language)} ({language})
              <Input value={bases[language] ?? ""} onChange={(event) => setBases((current) => ({ ...current, [language]: event.target.value }))} placeholder="https://" />
            </label>
          ))}
        </div>
      </div>
      <Field label="Sitemap URL (optional)" name="sitemapUrl" defaultValue={project?.sitemapUrl ?? ""} required={false} />
      <label className="grid gap-1.5 text-sm font-medium">Max pages
        <Input name="maxPages" type="number" min={1} max={30} defaultValue={project?.settings.maxPages ?? 10} />
      </label>
      <label className="grid gap-1.5 text-sm font-medium">Brand terms
        <Input name="brandTerms" defaultValue={project?.settings.brandTerms.join(", ") ?? ""} placeholder="Northwind, Northwind Shop" />
      </label>
      <label className="grid gap-1.5 text-sm font-medium">Extra technical terms
        <Input name="technicalTerms" defaultValue={project?.settings.technicalTerms.join(", ") ?? ""} />
      </label>
      <label className="grid gap-1.5 text-sm font-medium">Exclusion patterns
        <Textarea name="excludePatterns" defaultValue={project?.settings.excludePatterns.join("\n") ?? ""} placeholder={"/logout\n*checkout*"} />
      </label>
      <Button disabled={pending}>{pending ? "Saving…" : project ? "Save changes" : "Create project"}</Button>
    </form>
  );
}

function Field({ label, name, defaultValue, required = true }: { label: string; name: string; defaultValue?: string; required?: boolean }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">{label}
      <Input name={name} defaultValue={defaultValue} required={required} />
    </label>
  );
}
