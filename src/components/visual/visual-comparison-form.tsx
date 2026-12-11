"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { ViewportPicker } from "@/components/scan/viewport-picker";
import { DEFAULT_FLUID_WIDTH, formatViewport } from "@/lib/constants";
import type { ViewportName, VisualComparison } from "@/lib/domain";
import { FigmaUrlError, parseFigmaDesignUrl } from "@/lib/figma/parse-url";
import { formatDate, titleCaseStatus } from "@/lib/format";

export function VisualComparisonForm({ comparisons }: { comparisons: VisualComparison[] }) {
  const router = useRouter();
  const [figmaUrl, setFigmaUrl] = useState("");
  const [nodeId, setNodeId] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [viewports, setViewports] = useState<ViewportName[]>(["desktop"]);
  const [fluidWidth, setFluidWidth] = useState(DEFAULT_FLUID_WIDTH);
  const [pending, setPending] = useState(false);

  const preview = useMemo(() => {
    if (!figmaUrl.trim() && !nodeId.trim()) return null;
    try {
      return { design: parseFigmaDesignUrl(figmaUrl, nodeId), error: "" };
    } catch (error) {
      return { design: null, error: error instanceof FigmaUrlError ? error.message : "Enter a Figma design URL." };
    }
  }, [figmaUrl, nodeId]);

  function toggleViewport(viewport: ViewportName) {
    setViewports((current) => current.includes(viewport) ? current.filter((item) => item !== viewport) : [...current, viewport]);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (viewports.length === 0) {
      toast.error("Choose at least one viewport.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/visual-comparisons", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ figmaUrl, nodeId, websiteUrl, viewports, fluidWidth: viewports.includes("fluid700") ? fluidWidth : undefined }),
      });
      const body = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) {
        toast.error(body?.error || "The comparison request could not be saved.");
        return;
      }
      toast.success("Comparison request saved.");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-4xl">Figma vs live website</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Save a Figma frame and a public page. This step checks both links and stores the request. It does not export Figma, open the website, or report visual mismatches.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Comparison request</CardTitle></CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={onSubmit}>
            <div className="space-y-2">
              <Label htmlFor="figma-url">Figma design URL</Label>
              <Input id="figma-url" name="figmaUrl" type="url" required value={figmaUrl} onChange={(event) => setFigmaUrl(event.target.value)} placeholder="https://www.figma.com/design/…?node-id=1-2" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="node-id">Figma frame node</Label>
              <Input id="node-id" name="nodeId" value={nodeId} onChange={(event) => setNodeId(event.target.value)} placeholder="12:34 or 12-34" />
              <p className="text-sm text-muted-foreground">Leave this empty when the design URL already includes node-id. A typed node ID replaces the one in the URL.</p>
              {preview?.design ? <p className="text-sm text-navy">File {preview.design.fileKey} · node {preview.design.nodeId}</p> : null}
              {preview?.error ? <p className="text-sm text-destructive">{preview.error}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="website-url">Live website URL</Label>
              <Input id="website-url" name="websiteUrl" type="url" required value={websiteUrl} onChange={(event) => setWebsiteUrl(event.target.value)} placeholder="https://example.com/pricing" />
            </div>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-navy">Viewports</legend>
              <ViewportPicker selected={viewports} fluidWidth={fluidWidth} onToggle={toggleViewport} onFluidWidth={setFluidWidth} />
            </fieldset>
            <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Compare"}</Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Saved requests</CardTitle></CardHeader>
        <CardContent>
          {comparisons.length === 0 ? (
            <p className="text-sm text-muted-foreground">No comparison requests yet. A saved request has no screenshots and no mismatch findings.</p>
          ) : (
            <ul className="space-y-3">
              {comparisons.map((comparison) => (
                <li key={comparison.id} className="rounded-xl border border-border p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">{comparison.websiteUrl}</p>
                    <p className="text-muted-foreground">{titleCaseStatus(comparison.status)} · {formatDate(comparison.createdAt)}</p>
                  </div>
                  <p className="mt-1 text-muted-foreground">Figma file {comparison.fileKey} · node {comparison.nodeId} · {comparison.viewports.map((viewport) => formatViewport(viewport, comparison.fluidWidth)).join(", ")}</p>
                  {comparison.status === "saved" ? <p className="mt-1 text-muted-foreground">Comparison has not run. There are no screenshots or issues for this request.</p> : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
