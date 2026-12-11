import { Suspense } from "react";
import { connection } from "next/server";
import { aiConfigured, authMode, devAuthAllowed, isSupabaseConfigured, supabaseServiceKey } from "@/lib/config";

export const instant = false;

export default function SettingsPage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm">Loading…</p>}>
      <SettingsContent />
    </Suspense>
  );
}

async function SettingsContent() {
  await connection();
  const rows = [
    ["Authentication", authMode() === "supabase" ? "Supabase Auth" : "Development store"],
    ["Supabase URL and anon key", isSupabaseConfigured() ? "Configured" : "Missing"],
    ["Service role for the scan worker", supabaseServiceKey() ? "Configured" : "Missing"],
    ["AI provider key", aiConfigured() ? "Configured" : "Not set — deterministic scans still run"],
    ["Production development auth", devAuthAllowed() ? "Allowed" : "Blocked unless Supabase is configured"],
  ];
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="font-serif text-4xl">Setup</h1>
      <p className="text-sm leading-6 text-muted-foreground">Secrets are read from environment variables and are not shown here. Copy `.env.example` to `.env.local` and follow SETUP.md.</p>
      <dl className="divide-y divide-border rounded-2xl border border-border bg-white">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[240px_1fr]">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
