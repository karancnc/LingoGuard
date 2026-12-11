import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { hashPassword } from "@/lib/auth/passwords";
import { SESSION_COOKIE, sessionCookieOptions, signSession, sessionSecret } from "@/lib/auth/session";
import { devAuthAllowed, isSupabaseConfigured } from "@/lib/config";
import { getLocalStore } from "@/lib/db/local-store";
import { jsonError, jsonOk, readBody } from "@/lib/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { resetPasswordSchema } from "@/lib/validations/schemas";

export async function POST(request: Request) {
  const body = await readBody(request, resetPasswordSchema);
  if ("response" in body) return body.response;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.updateUser({ password: body.data.password });
    if (error) return jsonError(error.message, 400);
    return jsonOk({ ok: true });
  }

  if (!devAuthAllowed()) return jsonError("Configure Supabase Auth before resetting passwords.", 403);
  if (!body.data.token) return jsonError("Reset token is required.", 400);
  const tokenHash = createHash("sha256").update(body.data.token).digest("hex");
  const userId = await getLocalStore().consumeResetToken(tokenHash);
  if (!userId) return jsonError("This reset link is invalid or expired.", 400);
  await getLocalStore().updatePassword(userId, await hashPassword(body.data.password));
  (await cookies()).set(SESSION_COOKIE, signSession(userId, await sessionSecret()), sessionCookieOptions);
  return jsonOk({ ok: true, development: true });
}
