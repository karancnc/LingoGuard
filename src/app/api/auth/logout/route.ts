import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/config";
import { jsonOk } from "@/lib/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  (await cookies()).delete(SESSION_COOKIE);
  return jsonOk({ ok: true });
}
