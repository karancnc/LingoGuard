"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import type { IssueRecord, Scan, ScannedPageRecord } from "@/lib/domain";
import { ISSUE_CATEGORIES, SEVERITIES } from "@/lib/domain";
import { categoryLabel, formatDuration, languageLabel, titleCaseStatus } from "@/lib/format";

export function ScanResults({ scan, issues, pages }: { scan: Scan; issues: IssueRecord[]; pages: ScannedPageRecord[] }) {
  const router = useRouter();
  const [current, setCurrent] = useState(scan);
  const [items, setItems] = useState(issues);
  const [language, setLanguage] = useState("all");
  const [severity, setSeverity] = useState("all");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState("all");

  useEffect(() => {
    if (current.status !== "pending" && current.status !== "running") return;
    const timer = setInterval(async () => {
      const response = await fetch(`/api/scans/${current.id}`);
      const data = await response.json();
      if (data.scan) setCurrent(data.scan);
      if (data.scan?.status === "completed" || data.scan?.status === "failed" || data.scan?.status === "cancelled") {
        const issueResponse = await fetch(`/api/scans/${current.id}/issues`);
        const issueData = await issueResponse.json();
        setItems(issueData.issues ?? []);
        router.refresh();
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [current.id, current.status, router]);

  const filtered = useMemo(() => items.filter((issue) => {
    if (language !== "all" && issue.language !== language) return false;
    if (severity !== "all" && issue.severity !== severity) return false;
    if (category !== "all" && issue.category !== category) return false;
    if (page !== "all" && !JSON.stringify(issue.evidence).includes(page)) return false;
    return true;
  }), [items, language, severity, category, page]);

  const languages = [...new Set(items.map((issue) => issue.language))];
  const pageUrls = [...new Set(pages.map((item) => item.url))];
  const critical = items.filter((issue) => issue.severity === "critical").length;

  async function cancel() {
    const response = await fetch(`/api/scans/${current.id}/cancel`, { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Could not cancel the scan.");
      return;
    }
    setCurrent(data.scan);
    toast.success("Scan cancelled.");
  }

  async function exportReport(format: "csv" | "pdf") {
    const response = await fetch(`/api/scans/${current.id}/report`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ format }) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Could not create the report.");
      return;
    }
    const download = document.createElement("a");
    download.href = `/api/reports/${data.report.id}`;
    download.click();
  }

  async function updateStatus(id: string, status: string) {
    const response = await fetch(`/api/issues/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Could not update the issue.");
      return;
    }
    setItems((currentItems) => currentItems.map((issue) => issue.id === id ? data.issue : issue));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-4xl">Scan results</h1>
          <p className="mt-1 text-sm text-muted-foreground">{current.config.sourceBase}</p>
        </div>
        <Badge tone={current.status}>{titleCaseStatus(current.status)}</Badge>
      </div>
      {(current.status === "pending" || current.status === "running") ? (
        <div className="rounded-2xl border border-border bg-white p-5">
          <p className="text-sm">Processed {current.pagesCompleted} of {current.totalPages || "…"} pages.</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-accent" style={{ width: `${current.totalPages ? Math.min(100, (current.pagesCompleted / current.totalPages) * 100) : 8}%` }} /></div>
          <Button className="mt-4" variant="outline" onClick={cancel}>Cancel scan</Button>
        </div>
      ) : null}
      {current.errorMessage ? <p className="rounded-xl bg-[#fee4e2] px-4 py-3 text-sm text-destructive">{current.errorMessage}</p> : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Quality score", current.qualityScore ?? "—"],
          ["Pages", pages.length || current.pagesCompleted],
          ["Languages", current.config.targetLanguages.length + 1],
          ["Issues", items.length],
          ["Critical", critical],
          ["Warnings", items.length - critical],
          ["Duration", formatDuration(current.startedAt, current.completedAt)],
        ].map(([label, value]) => <div key={String(label)} className="rounded-2xl border border-border bg-white p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p></div>)}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={current.status === "pending" || current.status === "running"} onClick={() => exportReport("csv")}>Export CSV</Button>
        <Button variant="outline" disabled={current.status === "pending" || current.status === "running"} onClick={() => exportReport("pdf")}>Export PDF</Button>
      </div>
      <div className="grid gap-2 md:grid-cols-4">
        <Select value={category} onChange={(event) => setCategory(event.target.value)}><option value="all">All issues</option>{ISSUE_CATEGORIES.map((item) => <option key={item} value={item}>{categoryLabel(item)}</option>)}</Select>
        <Select value={language} onChange={(event) => setLanguage(event.target.value)}><option value="all">All languages</option>{languages.map((item) => <option key={item} value={item}>{languageLabel(item)}</option>)}</Select>
        <Select value={severity} onChange={(event) => setSeverity(event.target.value)}><option value="all">All severities</option>{SEVERITIES.map((item) => <option key={item} value={item}>{item}</option>)}</Select>
        <Select value={page} onChange={(event) => setPage(event.target.value)}><option value="all">All pages</option>{pageUrls.map((url) => <option key={url} value={url}>{url}</option>)}</Select>
      </div>
      <div className="space-y-3">
        {filtered.map((issue) => (
          <article key={issue.id} className="rounded-2xl border border-border bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Link href={`/dashboard/scans/${current.id}/issues/${issue.id}`} className="font-semibold">{issue.title}</Link>
                <p className="mt-1 text-sm text-muted-foreground">{issue.description}</p>
              </div>
              <div className="flex gap-2"><Badge tone={issue.severity}>{issue.severity}</Badge><Badge>{languageLabel(issue.language)}</Badge></div>
            </div>
            <dl className="mt-3 grid gap-1 text-sm text-muted-foreground">
              <div>Page: {String(issue.evidence.targetUrl ?? issue.evidence.sourceUrl ?? "")}</div>
              {issue.elementSelector ? <div>Selector: {issue.elementSelector}</div> : null}
              {issue.sourceText ? <div>Source: {issue.sourceText}</div> : null}
              {issue.targetText !== null ? <div>Translated: {issue.targetText || "—"}</div> : null}
              {issue.aiRecommendation ? <div>Suggestion: {issue.aiRecommendation}</div> : null}
            </dl>
            {issue.screenshotUrl ? <Image src={`/api/media/${issue.screenshotUrl}`} alt="Screenshot evidence for this issue" width={960} height={540} unoptimized className="mt-3 h-auto max-h-48 w-auto rounded-xl border border-border" /> : null}
            <label className="mt-3 flex items-center gap-2 text-sm">Status
              <Select value={issue.status} onChange={(event) => updateStatus(issue.id, event.target.value)}>
                <option value="open">Open</option>
                <option value="in_review">In review</option>
                <option value="fixed">Fixed</option>
                <option value="ignored">Ignored</option>
              </Select>
            </label>
          </article>
        ))}
        {filtered.length === 0 ? <p className="text-sm text-muted-foreground">{current.status === "completed" ? "No issues match these filters." : "Issues appear here as the scan saves them."}</p> : null}
      </div>
    </div>
  );
}
