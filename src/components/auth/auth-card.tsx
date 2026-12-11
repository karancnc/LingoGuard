"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function AuthCard({
  mode,
  development,
  unavailable = false,
}: {
  mode: "login" | "signup" | "forgot" | "reset";
  development: boolean;
  unavailable?: boolean;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, setPending] = useState(false);
  const [resetUrl, setResetUrl] = useState("");
  const next = params.get("next") || "/dashboard";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    const form = new FormData(event.currentTarget);
    const payload: Record<string, string> = {};
    for (const [key, value] of form.entries()) payload[key] = String(value);
    if (mode === "reset" && params.get("token")) payload.token = params.get("token") ?? "";
    const endpoint = mode === "login" ? "/api/auth/login" : mode === "signup" ? "/api/auth/signup" : mode === "forgot" ? "/api/auth/forgot-password" : "/api/auth/reset-password";
    const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      toast.error(data.error ?? "Request failed.");
      return;
    }
    if (mode === "forgot") {
      setResetUrl(data.resetUrl ?? "");
      toast.success(data.message ?? "Check your email.");
      return;
    }
    if (data.confirmationRequired) {
      toast.success("Check your email to confirm the account.");
      router.push("/login");
      return;
    }
    toast.success(mode === "reset" ? "Password updated." : "Signed in.");
    router.push(next.startsWith("/") ? next : "/dashboard");
    router.refresh();
  }

  const title = mode === "login" ? "Log in" : mode === "signup" ? "Create your account" : mode === "forgot" ? "Forgot password" : "Choose a new password";
  const action = mode === "forgot" ? "Email reset link" : mode === "reset" ? "Update password" : title;

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <Link href="/"><Logo /></Link>
      <div className="mt-8 rounded-3xl border border-border bg-white p-6 shadow-sm">
        <h1 className="font-serif text-3xl text-navy">{title}</h1>
        {development ? <p className="mt-3 rounded-xl bg-[#f7f8fc] px-3 py-2 text-sm leading-6 text-muted-foreground">Development auth is active because Supabase is not configured. Accounts stay in the local .data store and are not production authentication.</p> : null}
        {unavailable ? <p className="mt-3 rounded-xl bg-[#f7f8fc] px-3 py-2 text-sm leading-6 text-muted-foreground">This live site cannot create or sign in to an account yet. Add the Supabase URL and anon key to the deployment. Local accounts are not used here.</p> : null}
        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          {mode === "signup" ? <Field name="fullName" label="Full name" autoComplete="name" /> : null}
          {mode !== "reset" ? <Field name="email" label="Email" type="email" autoComplete="email" /> : null}
          {mode !== "forgot" ? <Field name="password" label="Password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} /> : null}
          <Button className="w-full" disabled={pending || unavailable}>{pending ? "Please wait…" : action}</Button>
        </form>
        {resetUrl ? <p className="mt-4 break-all text-sm"><a className="text-accent underline" href={resetUrl}>{resetUrl}</a></p> : null}
        <div className="mt-4 space-y-2 text-sm text-muted-foreground">
          {mode === "login" ? <p>New here? <Link className="font-medium text-navy" href="/signup">Create an account</Link></p> : null}
          {mode === "signup" ? <p>Already registered? <Link className="font-medium text-navy" href="/login">Log in</Link></p> : null}
          {mode === "login" ? <p><Link className="font-medium text-navy" href="/forgot-password">Forgot password</Link></p> : null}
        </div>
      </div>
    </div>
  );
}

function Field({ name, label, type = "text", autoComplete }: { name: string; label: string; type?: string; autoComplete?: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} type={type} autoComplete={autoComplete} required />
    </div>
  );
}
