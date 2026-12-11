"use client";

import Image from "next/image";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import type { IssueRecord, ScannedPageRecord } from "@/lib/domain";
import { categoryLabel, languageLabel } from "@/lib/format";

export function IssueDetail({ issue, pages }: { issue: IssueRecord; pages: ScannedPageRecord[] }) {
  const [status, setStatus] = useState(issue.status);
  const sourceShot = typeof issue.evidence.sourceScreenshot === "string" ? issue.evidence.sourceScreenshot : null;
  const targetShot = typeof issue.evidence.targetScreenshot === "string" ? issue.evidence.targetScreenshot : issue.screenshotUrl;
  const page = pages.find((item) => item.id === issue.pageId);
  const content = page?.extractedContent as { elements?: { selector: string; text: string; tag: string }[] } | null;
  const element = content?.elements?.find((item) => item.selector === issue.elementSelector);

  async function update(next: IssueRecord["status"]) {
    const response = await fetch(`/api/issues/${issue.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: next }) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Could not update the issue.");
      return;
    }
    setStatus(next);
    toast.success("Issue updated.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{categoryLabel(issue.category)} · {languageLabel(issue.language)}</p>
          <h1 className="mt-1 font-serif text-4xl">{issue.title}</h1>
        </div>
        <Badge tone={issue.severity}>{issue.severity}</Badge>
      </div>
      <p className="max-w-3xl text-sm leading-6">{issue.description}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <Shot title="Source language screenshot" file={sourceShot} />
        <Shot title="Target language screenshot" file={targetShot} />
      </div>
      <div className="grid gap-3 rounded-2xl border border-border bg-white p-5 text-sm md:grid-cols-2">
        <p><strong>Original text:</strong> {issue.sourceText || "Not extracted"}</p>
        <p><strong>Translated text:</strong> {issue.targetText === null ? "Not extracted" : issue.targetText || "Empty"}</p>
        <p><strong>Selector:</strong> {issue.elementSelector || "Not available"}</p>
        <p><strong>Viewport:</strong> {String(issue.evidence.viewport ?? page?.viewport ?? "Not recorded")}</p>
        <p className="md:col-span-2 break-all"><strong>Page:</strong> {String(issue.evidence.targetUrl ?? page?.url ?? "Not recorded")}</p>
        {element ? <p className="md:col-span-2"><strong>DOM:</strong> {element.tag} {element.selector}</p> : null}
        {issue.aiRecommendation ? <p className="md:col-span-2"><strong>Suggested correction:</strong> {issue.aiRecommendation}</p> : <p className="md:col-span-2 text-muted-foreground">No AI recommendation was stored for this finding.</p>}
        {issue.confidence !== null ? <p>Confidence: {issue.confidence}</p> : null}
      </div>
      <label className="flex max-w-xs items-center gap-2 text-sm">Status
        <Select value={status} onChange={(event) => update(event.target.value as IssueRecord["status"])}>
          <option value="open">Open</option>
          <option value="in_review">In review</option>
          <option value="fixed">Fixed</option>
          <option value="ignored">Ignored</option>
        </Select>
      </label>
    </div>
  );
}

function Shot({ title, file }: { title: string; file: string | null }) {
  return (
    <figure className="rounded-2xl border border-border bg-white p-3">
      <figcaption className="mb-2 text-sm font-medium">{title}</figcaption>
      {file ? <Image src={`/api/media/${file}`} alt={title} width={960} height={540} unoptimized className="h-auto w-full rounded-xl border border-border" /> : <p className="text-sm text-muted-foreground">No screenshot was captured.</p>}
    </figure>
  );
}
