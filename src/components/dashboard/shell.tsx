"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Columns2, FileBarChart, FolderKanban, LayoutDashboard, Menu, ScanLine, Settings, X } from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/logo";
import type { PublicUser } from "@/lib/domain";
import { cn } from "@/lib/utils";

const items = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/projects", label: "Projects", icon: FolderKanban },
  { href: "/dashboard/scan", label: "New scan", icon: ScanLine },
  { href: "/dashboard/visual-comparison", label: "Visual QA", icon: Columns2 },
  { href: "/dashboard/reports", label: "Reports", icon: FileBarChart },
  { href: "/dashboard/settings", label: "Setup", icon: Settings },
];

export function DashboardShell({ user, development, children }: { user: PublicUser; development: boolean; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.success("Signed out.");
    router.push("/");
    router.refresh();
  }

  const nav = (
    <nav className="space-y-1">
      {items.map((item) => {
        const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
        const Icon = item.icon;
        return (
          <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className={cn("flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium", active ? "bg-[#e8ebff] text-accent" : "text-navy hover:bg-muted")}>
            <Icon size={16} /> {item.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-background md:grid md:grid-cols-[240px_1fr]">
      <aside className="hidden border-r border-border bg-white px-4 py-5 md:block">
        <Link href="/"><Logo /></Link>
        <div className="mt-8">{nav}</div>
      </aside>
      <div>
        <header className="flex h-16 items-center justify-between border-b border-border bg-white px-4">
          <button className="grid h-10 w-10 place-items-center rounded-full border border-border md:hidden" onClick={() => setOpen(true)} aria-label="Open navigation"><Menu size={18} /></button>
          <p className="hidden text-sm text-muted-foreground md:block">Localization quality assurance</p>
          <div className="flex items-center gap-3 text-sm">
            <span className="max-w-40 truncate font-medium">{user.fullName || user.email}</span>
            <button className="rounded-full border border-border px-3 py-1.5" onClick={logout}>Log out</button>
          </div>
        </header>
        {development ? <p className="border-b border-border bg-[#f7f8fc] px-4 py-2 text-sm text-muted-foreground">Development mode: accounts and scans are stored locally until Supabase credentials are added.</p> : null}
        <div className="px-4 py-6 md:px-8">{children}</div>
      </div>
      {open ? (
        <div className="fixed inset-0 z-40 bg-[#122033]/40 md:hidden" onClick={() => setOpen(false)}>
          <div className="h-full w-72 bg-white p-4" onClick={(event) => event.stopPropagation()}>
            <div className="mb-6 flex items-center justify-between"><Logo /><button aria-label="Close" onClick={() => setOpen(false)}><X size={18} /></button></div>
            {nav}
          </div>
        </div>
      ) : null}
    </div>
  );
}
