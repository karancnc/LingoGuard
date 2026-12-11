"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

const links = [
  { href: "#product", label: "Product" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#issues", label: "Issues" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href="/"><Logo /></Link>
        <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          {links.map((link) => <a key={link.href} href={link.href} className="hover:text-navy">{link.label}</a>)}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Button variant="ghost" asChild><Link href="/login">Login</Link></Button>
          <Button asChild><Link href="/signup">Get Started</Link></Button>
        </div>
        <button className="grid h-10 w-10 place-items-center rounded-full border border-border md:hidden" onClick={() => setOpen((value) => !value)} aria-label="Menu">
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>
      {open ? (
        <div className="space-y-3 border-t border-border px-4 py-4 md:hidden">
          {links.map((link) => <a key={link.href} href={link.href} className="block text-sm" onClick={() => setOpen(false)}>{link.label}</a>)}
          <div className="flex gap-2 pt-2">
            <Button variant="outline" asChild><Link href="/login">Login</Link></Button>
            <Button asChild><Link href="/signup">Get Started</Link></Button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
