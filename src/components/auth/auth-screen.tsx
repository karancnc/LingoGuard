import { Suspense } from "react";
import { connection } from "next/server";
import { AuthCard } from "@/components/auth/auth-card";
import { authMode, devAuthAllowed } from "@/lib/config";

type AuthModeName = "login" | "signup" | "forgot" | "reset";

export function AuthScreen({ mode }: { mode: AuthModeName }) {
  return (
    <Suspense fallback={<p className="p-8 text-sm">Loading…</p>}>
      <AuthScreenContent mode={mode} />
    </Suspense>
  );
}

async function AuthScreenContent({ mode }: { mode: AuthModeName }) {
  await connection();
  const localAuth = devAuthAllowed();
  return <AuthCard mode={mode} development={authMode() === "development" && localAuth} unavailable={!localAuth && authMode() === "development"} />;
}
