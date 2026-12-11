import { Suspense } from "react";
import { connection } from "next/server";
import { AuthCard } from "@/components/auth/auth-card";
import { authMode, devAuthAllowed } from "@/lib/config";

export const instant = false;

export default async function SignupPage() {
  await connection();
  if (!devAuthAllowed() && authMode() === "development") {
    return <main className="mx-auto max-w-lg px-4 py-20"><h1 className="font-serif text-4xl">Supabase is required</h1><p className="mt-3 text-sm leading-6 text-muted-foreground">Production mode will not create local accounts. Add the Supabase URL and anon key, then restart the server.</p></main>;
  }
  return (
    <Suspense fallback={<p className="p-8 text-sm">Loading…</p>}>
      <AuthCard mode="signup" development={authMode() === "development"} />
    </Suspense>
  );
}
