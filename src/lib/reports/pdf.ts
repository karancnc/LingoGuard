import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { readLocalFile, screenshotRoot } from "@/lib/scanner/screenshot-manager";
import type { IssueRecord, Project, Scan, ScannedPageRecord } from "@/lib/domain";
import { categoryLabel, formatDate, formatDuration } from "@/lib/format";
import { languageName } from "@/lib/languages";

export async function buildPdfReport(input: {
  project: Project;
  scan: Scan;
  issues: IssueRecord[];
  pages: ScannedPageRecord[];
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page = doc.addPage([612, 792]);
  let y = 750;
  const ink = rgb(0.07, 0.13, 0.22);
  const muted = rgb(0.35, 0.42, 0.52);

  const draw = (text: string, size = 11, weight: "regular" | "bold" = "regular", color = ink) => {
    const used = weight === "bold" ? bold : font;
    const lines = wrap(pdfSafe(text), size === 18 ? 48 : 90);
    for (const line of lines) {
      if (y < 60) {
        page = doc.addPage([612, 792]);
        y = 750;
      }
      page.drawText(line, { x: 48, y, size, font: used, color });
      y -= size + 6;
    }
  };

  draw("LingoGuard AI scan report", 18, "bold");
  y -= 6;
  draw(input.project.name, 14, "bold");
  draw(input.project.websiteName || input.project.baseUrl, 11, "regular", muted);
  draw(`Languages: ${languageName(input.scan.config.sourceLanguage)} to ${input.scan.config.targetLanguages.map(languageName).join(", ")}`, 11);
  draw(`Pages recorded: ${input.pages.length}. Issues: ${input.issues.length}. Quality score: ${input.scan.qualityScore ?? "—"}.`, 11);
  draw(`Duration: ${formatDuration(input.scan.startedAt, input.scan.completedAt)}. Started ${formatDate(input.scan.startedAt)}.`, 11);
  y -= 8;
  draw("Issues by severity", 13, "bold");
  for (const severity of ["critical", "high", "medium", "low"]) {
    draw(`${severity}: ${input.issues.filter((issue) => issue.severity === severity).length}`, 11);
  }
  y -= 8;
  draw("Findings", 13, "bold");
  const visible = input.issues.slice(0, 80);
  for (const issue of visible) {
    y -= 4;
    draw(`${issue.severity.toUpperCase()} · ${categoryLabel(issue.category)} · ${issue.language}`, 11, "bold");
    draw(issue.title, 11);
    draw(issue.description, 10, "regular", muted);
    if (issue.sourceText) draw(`Source: ${issue.sourceText}`, 10);
    if (issue.targetText) draw(`Target: ${issue.targetText}`, 10);
    const url = typeof issue.evidence.targetUrl === "string" ? issue.evidence.targetUrl : "";
    if (url) draw(url, 9, "regular", muted);
    if (issue.aiRecommendation) draw(`Suggestion: ${issue.aiRecommendation}`, 10);
  }
  if (input.issues.length > visible.length) draw(`${input.issues.length - visible.length} more issues are included in the CSV export.`, 10, "regular", muted);

  let images = 0;
  for (const issue of input.issues) {
    if (images >= 6 || !issue.screenshotUrl) continue;
    const bytes = await readLocalFile(screenshotRoot(), issue.screenshotUrl);
    if (!bytes) continue;
    try {
      const embedded = await doc.embedPng(bytes);
      if (y < 280) {
        page = doc.addPage([612, 792]);
        y = 750;
      }
      const width = 240;
      const height = Math.min(180, (embedded.height / embedded.width) * width);
      y -= height + 8;
      page.drawImage(embedded, { x: 48, y, width, height });
      y -= 16;
      images += 1;
    } catch {
      continue;
    }
  }

  return doc.save();
}

function pdfSafe(value: string): string {
  return value.replace(/[^\x09\x0A\x0D\x20-\x7E]/g, "?");
}

function wrap(value: string, width: number): string[] {
  const words = value.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > width) {
      if (current) lines.push(current);
      current = word.slice(0, width);
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}
