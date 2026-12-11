import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Logo } from "@/components/logo";
import { SiteHeader } from "@/components/landing/site-header";
import { Button } from "@/components/ui/button";
import { LANGUAGES } from "@/lib/languages";

const issues = [
  "Missing translations",
  "Untranslated source text",
  "Text overflow and clipping",
  "Broken layouts from longer copy",
  "Desktop, tablet, and mobile differences",
  "Broken buttons and links",
  "Missing language navigation",
  "Missing titles and meta descriptions",
  "Inconsistent terminology",
  "AI-suggested corrections",
];

const steps = [
  { title: "Add the site", body: "Create a project and map each language to its own URL, path, subdomain, or domain." },
  { title: "Choose what to scan", body: "Discover pages from a sitemap, a crawl of the same site, or a list of URLs you provide." },
  { title: "Open real browsers", body: "Playwright loads the pages at desktop, tablet, and mobile sizes and measures the rendered UI." },
  { title: "Review evidence", body: "Each finding keeps the extracted text, selector, screenshot, and a suggested correction." },
];

const plans = [
  { name: "Starter", price: "Free", detail: "1 active project and scans up to the configured page limit.", points: ["Browser-based checks", "CSV and PDF reports", "Development or Supabase auth"] },
  { name: "Team", price: "Custom", detail: "For agencies running localization QA across several sites.", points: ["Multiple projects", "Shared terminology rules", "Historical scan reports"] },
  { name: "Agency", price: "Custom", detail: "For teams that need a dedicated worker and storage bucket.", points: ["Separate scan worker", "Supabase storage", "Provider-configurable AI"] },
];

const faqs = [
  { q: "Does the scan invent page text?", a: "No. Findings are based on text, measurements, and metadata extracted from the opened pages. AI suggestions are dropped when they mention text that was not extracted." },
  { q: "What if the AI key is missing?", a: "Deterministic checks still run. Missing translations, untranslated phrases, overflow, links, and metadata do not require an AI provider." },
  { q: "Can it scan localhost?", a: "Production scans block localhost, private networks, and cloud metadata addresses. A test-only environment flag exists for the local fixture site." },
  { q: "Where do long scans run?", a: "The scan is saved first, then a Node.js worker processes it outside the request. Serverless hosts should run the worker as a separate process." },
];

export default function HomePage() {
  return (
    <div className="bg-white text-navy">
      <SiteHeader />
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 md:grid-cols-[1.1fr_0.9fr] md:py-24">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-accent">Localization QA</p>
            <h1 className="mt-4 font-serif text-5xl leading-[1.05] text-navy md:text-6xl">Find Website Localization Bugs Before Your Customers Do.</h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-muted-foreground">Automatically scan multilingual websites for missing translations, broken layouts, text overflow and localization issues with AI-powered browser testing.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" asChild><Link href="/signup">Start Free Scan <ArrowRight size={16} /></Link></Button>
              <Button size="lg" variant="outline" asChild><a href="#product">Explore Features</a></Button>
            </div>
          </div>
          <div className="rounded-3xl border border-border bg-[#f7f8fc] p-4 shadow-sm">
            <div className="rounded-2xl border border-border bg-white p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Scan report illustration</span>
                <span className="rounded-full bg-[#e8ebff] px-2 py-1 font-semibold text-accent">Score 82</span>
              </div>
              <div className="mt-4 space-y-3">
                {[
                  ["German", "Empty button label", "High"],
                  ["French", "Add to cart was not translated", "High"],
                  ["Japanese", "Promo text is clipped", "Medium"],
                ].map(([language, title, severity]) => (
                  <div key={title} className="flex items-center justify-between rounded-xl border border-border px-3 py-3">
                    <div>
                      <p className="text-sm font-medium">{title}</p>
                      <p className="text-xs text-muted-foreground">{language}</p>
                    </div>
                    <span className="text-xs font-semibold text-warning">{severity}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs leading-5 text-muted-foreground">Illustration only. The dashboard shows results saved from your scans.</p>
            </div>
          </div>
        </section>

        <section id="product" className="border-y border-border bg-[#f7f8fc]">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 md:grid-cols-3">
            {[
              ["Compare language versions", "Pair a source page with each configured language URL instead of assuming every site uses the same path."],
              ["Measure the rendered page", "Overflow and layout checks use browser geometry, not a guess from string length."],
              ["Keep the evidence", "Selectors, extracted strings, viewport size, and screenshots stay attached to each issue."],
            ].map(([title, body]) => (
              <article key={title} className="rounded-2xl border border-border bg-white p-6">
                <h2 className="text-lg font-semibold">{title}</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="font-serif text-4xl">How it works</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {steps.map((step, index) => (
              <article key={step.title} className="rounded-2xl border border-border p-5">
                <p className="text-sm font-semibold text-accent">0{index + 1}</p>
                <h3 className="mt-3 font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="issues" className="bg-[#f7f8fc]">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <h2 className="font-serif text-4xl">Localization issues detected</h2>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {issues.map((issue) => (
                <div key={issue} className="flex items-center gap-3 rounded-2xl border border-border bg-white px-4 py-3 text-sm">
                  <Check size={16} className="text-accent" /> {issue}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="languages" className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="font-serif text-4xl">Supported languages</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">Choose a source language and any combination of targets. The configured URL for each language is the source of truth.</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {LANGUAGES.map((language) => (
              <span key={language.code} className="rounded-full border border-border bg-white px-3 py-1.5 text-sm">{language.name}</span>
            ))}
          </div>
        </section>

        <section id="preview" className="bg-[#122033] text-white">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 md:grid-cols-[0.8fr_1.2fr] md:items-center">
            <div>
              <h2 className="font-serif text-4xl">Dashboard preview</h2>
              <p className="mt-3 text-sm leading-6 text-white/70">Quality score, issue mix, and scan history are calculated from saved projects. An empty account shows an empty state, not sample metrics.</p>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-3xl bg-white/5 p-4">
              {["Projects", "Pages scanned", "Open issues", "Quality score"].map((label) => (
                <div key={label} className="rounded-2xl bg-white p-4 text-navy">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="mt-2 text-2xl font-semibold">—</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="font-serif text-4xl">Pricing plans</h2>
          <p className="mt-3 text-sm text-muted-foreground">Billing is not part of this MVP. Create an account to run scans.</p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {plans.map((plan) => (
              <article key={plan.name} className="flex flex-col rounded-2xl border border-border p-6">
                <h3 className="text-lg font-semibold">{plan.name}</h3>
                <p className="mt-2 font-serif text-4xl">{plan.price}</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{plan.detail}</p>
                <ul className="mt-4 space-y-2 text-sm">
                  {plan.points.map((point) => <li key={point} className="flex gap-2"><Check size={16} className="mt-0.5 text-accent" />{point}</li>)}
                </ul>
                <Button className="mt-6" asChild><Link href="/signup">Start Free Scan</Link></Button>
              </article>
            ))}
          </div>
        </section>

        <section id="faq" className="bg-[#f7f8fc]">
          <div className="mx-auto max-w-3xl px-4 py-16">
            <h2 className="font-serif text-4xl">FAQ</h2>
            <div className="mt-6 space-y-3">
              {faqs.map((item) => (
                <details key={item.q} className="rounded-2xl border border-border bg-white px-5 py-4">
                  <summary className="cursor-pointer font-medium">{item.q}</summary>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <Logo />
          <p>LingoGuard AI scans multilingual websites for localization defects.</p>
          <Link href="/login" className="font-medium text-navy">Login</Link>
        </div>
      </footer>
    </div>
  );
}
