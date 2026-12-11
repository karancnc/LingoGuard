import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseServiceKey, supabaseUrl } from "@/lib/config";

export function createSupabaseServiceClient() {
  const key = supabaseServiceKey();
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured. The scan worker needs it to save results.");
  return createClient(supabaseUrl(), key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
