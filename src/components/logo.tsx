export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-semibold tracking-tight text-navy ${className}`}>
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-navy text-sm text-white">LG</span>
      LingoGuard
    </span>
  );
}
