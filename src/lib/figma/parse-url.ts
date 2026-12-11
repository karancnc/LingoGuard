export class FigmaUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FigmaUrlError";
  }
}

export interface ParsedFigmaDesign {
  figmaUrl: string;
  fileKey: string;
  nodeId: string;
}

const FILE_KEY = /^[A-Za-z0-9]{10,128}$/;
const NODE_ID = /^(?:I)?\d+:\d+(?:;\d+:\d+)*$/;
const DESIGN_KINDS = new Set(["design", "file", "proto"]);

export function normalizeFigmaNodeId(raw: string): string | null {
  let decoded = raw.trim();
  if (!decoded) return null;
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    return null;
  }
  const first = decoded.split(",")[0]?.trim() ?? "";
  const normalized = first.replace(/-/g, ":");
  return NODE_ID.test(normalized) ? normalized : null;
}

export function parseFigmaDesignUrl(raw: string, nodeOverride = ""): ParsedFigmaDesign {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new FigmaUrlError("Enter a Figma design URL.");
  }
  if (url.protocol !== "https:") {
    throw new FigmaUrlError("Figma links must use https.");
  }
  if (url.username || url.password) {
    throw new FigmaUrlError("Figma links cannot include a username or password.");
  }
  const host = url.hostname.toLowerCase().replace(/\.+$/, "");
  if (host !== "figma.com" && host !== "www.figma.com") {
    throw new FigmaUrlError("Use a www.figma.com design, file, or prototype link.");
  }

  const parts = url.pathname.split("/").filter(Boolean);
  if (parts[0] === "community") {
    throw new FigmaUrlError("Community links cannot be compared. Open the file in Figma and copy its design link.");
  }
  if (!parts[0] || !DESIGN_KINDS.has(parts[0])) {
    throw new FigmaUrlError("Use a www.figma.com/design, /file, or /proto link.");
  }

  let fileKey = parts[1] ?? "";
  if (parts[2] === "branch" && parts[3]) fileKey = parts[3];
  if (!FILE_KEY.test(fileKey)) {
    throw new FigmaUrlError("That Figma link does not include a file key.");
  }

  const override = nodeOverride.trim();
  const nodeId = override
    ? normalizeFigmaNodeId(override)
    : normalizeFigmaNodeId(url.searchParams.get("node-id") ?? "");
  if (!nodeId) {
    throw new FigmaUrlError(override
      ? "Node ID must look like 12:34 or 12-34."
      : "Choose a frame. Include node-id in the Figma URL, or enter a node ID.");
  }

  url.hash = "";
  return { figmaUrl: url.toString(), fileKey, nodeId };
}
