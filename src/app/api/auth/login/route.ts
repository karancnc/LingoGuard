import { cookies } from "next/headers";
import { verifyPassword } from "@/lib/auth/passwords";
import { SESSION_COOKIE, sessionCookieOptions, signSession, sessionSecret } from "@/lib/auth/session";
import { devAuthAllowed, isSupabaseConfigured } from "@/lib/config";
import { getLocalStore } from "@/lib/db/local-store";
import { jsonError, jsonOk, readBody } from "@/lib/api";
import { rateLimit } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loginSchema } from "@/lib/validations/schemas";

export async function POST(request: Request) {
  const body = await readBody(request, loginSchema);
  if ("response" in body) return body.response;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`login:${ip}`, 10, 15 * 60 * 1000)) return jsonError("Too many attempts. Try again later.", 429);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword({ email: body.data.email, password: body.data.password });
    if (error) return jsonError("Email or password is incorrect.", 401);
    return jsonOk({ ok: true });
  }

  if (!devAuthAllowed()) return jsonError("Configure Supabase Auth before signing in.", 403);
  const user = await getLocalStore().findUserByEmail(body.data.email);
  if (!user || !(await verifyPassword(body.data.password, user.passwordHash))) {
    return jsonError("Email or password is incorrect.", 401);
  }
  (await cookies()).set(SESSION_COOKIE, signSession(user.id, await sessionSecret()), sessionCookieOptions);
  return jsonOk({ ok: true, development: true });
}
