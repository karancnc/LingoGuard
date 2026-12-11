import { isUser, jsonError, requireUser } from "@/lib/api";
import { readLocalFile, resolveStoredFile, screenshotRoot } from "@/lib/scanner/screenshot-manager";
import { downloadStoredObject } from "@/lib/storage";

interface Context {
  params: Promise<{ key: string[] }>;
}

export async function GET(_request: Request, context: Context) {
  const user = await requireUser();
  if (!isUser(user)) return user;
  const { key: parts } = await context.params;
  const key = parts.join("/");
  if (!key.endsWith(".png") || !key.startsWith(`${user.id}/`) || !resolveStoredFile(screenshotRoot(), key)) {
    return jsonError("File not found.", 404);
  }
  const bytes = (await readLocalFile(screenshotRoot(), key)) ?? (await downloadStoredObject(key));
  if (!bytes) return jsonError("File not found.", 404);
  return new Response(new Uint8Array(bytes), {
    headers: { "content-type": "image/png", "cache-control": "private, max-age=3600" },
  });
}
