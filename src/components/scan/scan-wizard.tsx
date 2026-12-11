"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import type { Project, ViewportName } from "@/lib/domain";
import { TargetLanguagePicker } from "@/components/languages/target-language-picker";
import { LANGUAGES, languageName } from "@/lib/languages";
import { suggestLanguageBase } from "@/lib/scanner/url-mapping";
import { DEFAULT_FLUID_WIDTH, formatViewport } from "@/lib/constants";
import { ViewportPicker } from "@/components/scan/viewport-picker";

const steps = ["Website", "Source language", "Target languages", "Page discovery", "Viewports", "Start"];

export function ScanWizard({ projects, initialProjectId }: { projects: Project[]; initialProjectId?: string }) {
  const router = useRouter();
  const initial = projects.find((project) => project.id === (initialProjectId || projects[0]?.id));
  const [step, setStep] = useState(0);
  const [projectId, setProjectId] = useState(initial?.id ?? "");
  const [name, setName] = useState(initial?.name ?? "My Ecommerce Website");
  const [websiteName, setWebsiteName] = useState(initial?.websiteName ?? "");
  const [baseUrl, setBaseUrl] = useState(initial?.baseUrl ?? "https://example.com");
  const [source, setSource] = useState(initial?.sourceLanguage ?? "en");
  const [targets, setTargets] = useState<string[]>(initial?.targetLanguages ?? ["de", "fr", "ja"]);
  const [bases, setBases] = useState<Record<string, string>>(initial?.settings.languageBases ?? {});
  const [mode, setMode] = useState<"sitemap" | "manual" | "crawl">("crawl");
  const [sitemapUrl, setSitemapUrl] = useState(initial?.sitemapUrl ?? "");
  const [manualUrls, setManualUrls] = useState("");
  const [exclude, setExclude] = useState("");
  const [maxPages, setMaxPages] = useState(initial?.settings.maxPages ?? 10);
  const [viewports, setViewports] = useState<ViewportName[]>(["desktop", "mobile"]);
  const [fluidWidth, setFluidWidth] = useState(DEFAULT_FLUID_WIDTH);
  const [pending, setPending] = useState(false);

  function chooseProject(id: string) {
    setProjectId(id);
    const project = projects.find((item) => item.id === id);
    if (!project) return;
    setName(project.name);
    setWebsiteName(project.websiteName);
    setBaseUrl(project.baseUrl);
    setSource(project.sourceLanguage);
    setTargets(project.targetLanguages);
    setBases(project.settings.languageBases);
    setSitemapUrl(project.sitemapUrl);
    setMaxPages(project.settings.maxPages);
  }

  const selected = useMemo(() => [source, ...targets.filter((language) => language !== source)], [source, targets]);

  function ensureBases() {
    const next = { ...bases };
    for (const language of selected) {
      if (!next[language]) next[language] = suggestLanguageBase(baseUrl, language, "prefix");
    }
    setBases(next);
    return next;
  }

  function chooseSource(code: string) {
    setSource(code);
    setTargets((current) => current.filter((language) => language !== code));
  }

  async function start() {
    const targetLanguages = targets.filter((language) => language !== source);
    if (targetLanguages.length === 0) {
      toast.error("Choose a target language that is different from the source language.");
      return;
    }
    setPending(true);
    const languageBases = ensureBases();
    const projectPayload = {
      name,
      websiteName,
      baseUrl,
      sourceLanguage: source,
      targetLanguages,
      sitemapUrl,
      settings: { urlStrategy: "custom" as const, languageBases, excludePatterns: exclude.split("\n").map((item) => item.trim()).filter(Boolean), brandTerms: websiteName ? [websiteName] : [], technicalTerms: [], maxPages },
    };
    const projectResponse = await fetch(projectId ? `/api/projects/${projectId}` : "/api/projects", {
      method: projectId ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(projectPayload),
    });
    const projectData = await projectResponse.json().catch(() => ({}));
    if (!projectResponse.ok) {
      setPending(false);
      toast.error(projectData.error ?? "Could not save the project.");
      return;
    }
    const scanResponse = await fetch("/api/scans", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        projectId: projectData.project.id,
        discoveryMode: mode,
        sitemapUrl,
        manualUrls: manualUrls.split("\n").map((item) => item.trim()).filter(Boolean),
        excludePatterns: exclude.split("\n").map((item) => item.trim()).filter(Boolean),
        maxPages,
        viewports,
        fluidWidth: viewports.includes("fluid700") ? fluidWidth : undefined,
      }),
    });
    const scanData = await scanResponse.json().catch(() => ({}));
    setPending(false);
    if (!scanResponse.ok) {
      toast.error(scanData.error ?? "Could not start the scan.");
      return;
    }
    toast.success("Scan queued.");
    router.push(`/dashboard/scans/${scanData.scan.id}`);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <ol className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-6">
        {steps.map((label, index) => <li key={label} className={`rounded-full px-2 py-1 text-center ${index === step ? "bg-accent text-white" : "bg-white text-muted-foreground"}`}>{index + 1}. {label}</li>)}
      </ol>
      <div className="rounded-3xl border border-border bg-white p-6">
        {step === 0 ? (
          <div className="space-y-4">
            <h1 className="font-serif text-3xl">Website URL</h1>
            {projects.length > 0 ? <label className="grid gap-1 text-sm">Existing project<select className="h-11 rounded-xl border border-input px-3" value={projectId} onChange={(event) => chooseProject(event.target.value)}><option value="">Create a new project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label> : null}
            <label className="grid gap-1 text-sm">Project name<Input value={name} onChange={(event) => setName(event.target.value)} /></label>
            <label className="grid gap-1 text-sm">Website name<Input value={websiteName} onChange={(event) => setWebsiteName(event.target.value)} /></label>
            <label className="grid gap-1 text-sm">Base website URL<Input value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} /></label>
          </div>
        ) : null}
        {step === 1 ? (
          <div>
            <h1 className="font-serif text-3xl">Source language</h1>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {LANGUAGES.map((language) => <button type="button" key={language.code} className={`rounded-xl border px-3 py-2 text-left text-sm ${source === language.code ? "border-accent bg-[#e8ebff]" : "border-border"}`} onClick={() => chooseSource(language.code)}>{language.name}</button>)}
            </div>
          </div>
        ) : null}
        {step === 2 ? (
          <div className="space-y-4">
            <h1 className="font-serif text-3xl">Target languages</h1>
            <TargetLanguagePicker source={source} targets={targets} onToggle={(code) => setTargets((current) => current.includes(code) ? current.filter((item) => item !== code) : [...current, code])} />
            {selected.map((language) => (
              <label key={language} className="grid gap-1 text-sm">{languageName(language)} ({language}) URL
                <Input value={bases[language] ?? ""} placeholder={suggestLanguageBase(baseUrl || "https://example.com", language, "prefix")} onChange={(event) => setBases((current) => ({ ...current, [language]: event.target.value }))} />
              </label>
            ))}
          </div>
        ) : null}
        {step === 3 ? (
          <div className="space-y-4">
            <h1 className="font-serif text-3xl">Page discovery</h1>
            {(["crawl", "sitemap", "manual"] as const).map((option) => (
              <label key={option} className="flex items-center gap-2 text-sm"><input type="radio" checked={mode === option} onChange={() => setMode(option)} />{option === "crawl" ? "Crawl website links" : option === "sitemap" ? "Sitemap URL" : "Manual URLs"}</label>
            ))}
            {mode === "sitemap" ? <label className="grid gap-1 text-sm">Sitemap URL<Input value={sitemapUrl} onChange={(event) => setSitemapUrl(event.target.value)} /></label> : null}
            {mode === "manual" ? <label className="grid gap-1 text-sm">One URL per line<Textarea value={manualUrls} onChange={(event) => setManualUrls(event.target.value)} /></label> : null}
            <label className="grid gap-1 text-sm">Exclusion patterns<Textarea value={exclude} onChange={(event) => setExclude(event.target.value)} /></label>
            <label className="grid gap-1 text-sm">Maximum pages<Input type="number" min={1} max={30} value={maxPages} onChange={(event) => setMaxPages(Number(event.target.value))} /></label>
          </div>
        ) : null}
        {step === 4 ? (
          <div>
            <h1 className="font-serif text-3xl">Viewport sizes</h1>
            <div className="mt-4">
              <ViewportPicker
                selected={viewports}
                fluidWidth={fluidWidth}
                onToggle={(viewport) => setViewports((current) => current.includes(viewport) ? current.filter((item) => item !== viewport) : [...current, viewport])}
                onFluidWidth={setFluidWidth}
              />
            </div>
          </div>
        ) : null}
        {step === 5 ? (
          <div className="space-y-2 text-sm">
            <h1 className="font-serif text-3xl">Start scan</h1>
            <p>{name} · {baseUrl}</p>
            <p>Source {languageName(source)} · Targets {targets.map(languageName).join(", ")}</p>
            <p>Discovery: {mode}. Viewports: {viewports.map((viewport) => formatViewport(viewport, fluidWidth)).join(", ")}. Max pages: {maxPages}.</p>
            <Button disabled={pending || viewports.length === 0 || targets.length === 0} onClick={start}>{pending ? "Starting…" : "Start scan"}</Button>
          </div>
        ) : null}
        <div className="mt-6 flex justify-between">
          <Button type="button" variant="outline" disabled={step === 0} onClick={() => setStep((value) => value - 1)}>Back</Button>
          {step < 5 ? <Button type="button" onClick={() => { if (step === 2) ensureBases(); setStep((value) => value + 1); }}>Continue</Button> : null}
        </div>
      </div>
    </div>
  );
}
