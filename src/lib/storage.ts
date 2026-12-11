import "server-only";
import { isSupabaseConfigured, screenshotBucket, supabaseServiceKey } from "@/lib/config";
import { logError } from "@/lib/security/redact";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";

export async function uploadStoredObject(key: string, bytes: Buffer, contentType: string) {
  if (!isSupabaseConfigured() || !supabaseServiceKey()) return;
  try {
    const client = createSupabaseServiceClient();
    const { error } = await client.storage.from(screenshotBucket()).upload(key, bytes, { contentType, upsert: true });
    if (error) logError("Storage upload failed", error);
  } catch (error) {
    logError("Storage upload failed", error);
  }
}

export async function downloadStoredObject(key: string): Promise<Buffer | null> {
  if (!isSupabaseConfigured() || !supabaseServiceKey()) return null;
  try {
    const client = createSupabaseServiceClient();
    const { data, error } = await client.storage.from(screenshotBucket()).download(key);
    if (error || !data) return null;
    return Buffer.from(await data.arrayBuffer());
  } catch (error) {
    logError("Storage download failed", error);
    return null;
  }
}
