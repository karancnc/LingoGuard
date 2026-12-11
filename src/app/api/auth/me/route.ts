import { getCurrentUser } from "@/lib/auth";
import { authMode, aiConfigured, devAuthAllowed, isSupabaseConfigured, supabaseServiceKey } from "@/lib/config";
import { jsonOk } from "@/lib/api";

export async function GET() {
  const user = await getCurrentUser();
  return jsonOk({
    user,
    authMode: authMode(),
    developmentAuth: !isSupabaseConfigured(),
    devAuthAllowed: devAuthAllowed(),
    supabase: isSupabaseConfigured(),
    workerServiceKey: Boolean(supabaseServiceKey()),
    aiConfigured: aiConfigured(),
  });
}
