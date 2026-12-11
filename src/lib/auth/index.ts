import "server-only";
import { connection } from "next/server";
import { cookies } from "next/headers";
import { readSession, SESSION_COOKIE, sessionSecret } from "@/lib/auth/session";
import { devAuthAllowed, isSupabaseConfigured } from "@/lib/config";
import type { PublicUser } from "@/lib/domain";
import { getLocalStore } from "@/lib/db/local-store";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getCurrentUser(): Promise<PublicUser | null> {
  await connection();
  if (!isSupabaseConfigured()) {
    if (!devAuthAllowed()) return null;
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const userId = readSession(token, await sessionSecret());
    if (!userId) return null;
    return getLocalStore().findUserById(userId);
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const profile = await supabase.from("profiles").select("full_name, email").eq("id", data.user.id).maybeSingle();
  const metadataName = typeof data.user.user_metadata?.full_name === "string" ? data.user.user_metadata.full_name : "";
  return {
    id: data.user.id,
    email: profile.data?.email || data.user.email || "",
    fullName: profile.data?.full_name || metadataName,
  };
}
