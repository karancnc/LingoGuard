import "server-only";
import { getLocalStore } from "@/lib/db/local-store";
import type { DataStore } from "@/lib/db/types";
import { createSupabaseStore } from "@/lib/db/supabase-store";
import { isSupabaseConfigured } from "@/lib/config";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getRequestStore(): Promise<DataStore> {
  if (!isSupabaseConfigured()) return getLocalStore();
  return createSupabaseStore(await createSupabaseServerClient());
}

export function getWorkerStore(): DataStore {
  if (!isSupabaseConfigured()) return getLocalStore();
  return createSupabaseStore(createSupabaseServiceClient());
}
