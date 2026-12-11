import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const tones: Record<string, string> = {
  default: "bg-muted text-navy",
  accent: "bg-[#e8ebff] text-[#2736b5]",
  critical: "bg-[#fee4e2] text-[#b42318]",
  high: "bg-[#ffead5] text-[#b54708]",
  medium: "bg-[#fef7e0] text-[#8a6100]",
  low: "bg-[#eef2f6] text-[#475467]",
  success: "bg-[#dcfae6] text-[#067647]",
  running: "bg-[#e8ebff] text-[#2736b5]",
  pending: "bg-[#f2f4f7] text-[#475467]",
  completed: "bg-[#dcfae6] text-[#067647]",
  failed: "bg-[#fee4e2] text-[#b42318]",
  cancelled: "bg-[#f2f4f7] text-[#475467]",
  open: "bg-[#e8ebff] text-[#2736b5]",
  in_review: "bg-[#ffead5] text-[#b54708]",
  fixed: "bg-[#dcfae6] text-[#067647]",
  ignored: "bg-[#f2f4f7] text-[#475467]",
};

export function Badge({ className, tone = "default", ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: string }) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold capitalize", tones[tone] ?? tones.default, className)} {...props} />;
}
