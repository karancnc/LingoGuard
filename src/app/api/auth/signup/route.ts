import { cookies } from "next/headers";
import { hashPassword } from "@/lib/auth/passwords";
import { SESSION_COOKIE, sessionCookieOptions, signSession, sessionSecret } from "@/lib/auth/session";
import { devAuthAllowed, isSupabaseConfigured, appUrl } from "@/lib/config";
import { getLocalStore } from "@/lib/db/local-store";
import { jsonError, jsonOk, readBody } from "@/lib/api";
import { rateLimit } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signupSchema } from "@/lib/validations/schemas";

export async function POST(request: Request) {
  const body = await readBody(request, signupSchema);
  if ("response" in body) return body.response;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`signup:${ip}`, 8, 15 * 60 * 1000)) return jsonError("Too many attempts. Try again later.", 429);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email: body.data.email,
      password: body.data.password,
      options: { data: { full_name: body.data.fullName }, emailRedirectTo: `${appUrl()}/auth/callback` },
    });
    if (error) return jsonError(error.message, 400);
    return jsonOk({ user: { id: data.user?.id, email: data.user?.email, fullName: body.data.fullName }, confirmationRequired: !data.session });
  }

  if (!devAuthAllowed()) return jsonError("Configure Supabase Auth before creating accounts in production.", 403);
  try {
    const user = await getLocalStore().createUser({
      email: body.data.email,
      fullName: body.data.fullName,
      passwordHash: await hashPassword(body.data.password),
    });
    const token = signSession(user.id, await sessionSecret());
    (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions);
    return jsonOk({ user, confirmationRequired: false, development: true }, 201);
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Could not create the account.", 400);
  }
}
