import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-24">
      <h1 className="font-serif text-4xl">Page not found</h1>
      <p className="mt-3 text-sm text-muted-foreground">That route is not part of LingoGuard.</p>
      <Link href="/" className="mt-4 inline-block text-sm font-semibold text-accent">Back home</Link>
    </main>
  );
}
