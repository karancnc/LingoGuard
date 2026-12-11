import { createHash, randomBytes } from "node:crypto";
import { appUrl, devAuthAllowed, isSupabaseConfigured } from "@/lib/config";
import { getLocalStore } from "@/lib/db/local-store";
import { jsonError, jsonOk, readBody } from "@/lib/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { forgotPasswordSchema } from "@/lib/validations/schemas";

export async function POST(request: Request) {
  const body = await readBody(request, forgotPasswordSchema);
  if ("response" in body) return body.response;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resetPasswordForEmail(body.data.email, { redirectTo: `${appUrl()}/auth/callback?next=/reset-password` });
    if (error) return jsonError(error.message, 400);
    return jsonOk({ ok: true, message: "If an account exists, a reset email has been sent." });
  }

  if (!devAuthAllowed()) return jsonError("Configure Supabase Auth before resetting passwords.", 403);
  const user = await getLocalStore().findUserByEmail(body.data.email);
  if (!user) return jsonOk({ ok: true, message: "If an account exists, a reset link has been created." });
  const token = randomBytes(24).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await getLocalStore().saveResetToken(user.id, tokenHash, new Date(Date.now() + 60 * 60 * 1000).toISOString());
  const resetUrl = `${appUrl()}/reset-password?token=${token}`;
  return jsonOk({
    ok: true,
    development: true,
    message: "Development mode does not send email. Use the reset link below.",
    resetUrl,
  });
}
