import { Suspense } from "react";
import { connection } from "next/server";
import { AuthCard } from "@/components/auth/auth-card";
import { authMode } from "@/lib/config";

export const instant = false;

export default async function LoginPage() {
  await connection();
  return (
    <Suspense fallback={<p className="p-8 text-sm">Loading…</p>}>
      <AuthCard mode="login" development={authMode() === "development"} />
    </Suspense>
  );
}
