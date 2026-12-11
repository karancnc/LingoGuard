"use client";

import { DEFAULT_FLUID_WIDTH, FLUID_HEIGHT, FLUID_WIDTH_MAX, FLUID_WIDTH_MIN, VIEWPORTS, formatViewport } from "@/lib/constants";
import { VIEWPORT_NAMES, type ViewportName } from "@/lib/domain";
import { Input } from "@/components/ui/input";

export function ViewportPicker({
  selected,
  fluidWidth,
  onToggle,
  onFluidWidth,
}: {
  selected: ViewportName[];
  fluidWidth: number;
  onToggle: (viewport: ViewportName) => void;
  onFluidWidth: (width: number) => void;
}) {
  return (
    <div className="space-y-2">
      {VIEWPORT_NAMES.map((viewport) => {
        const checked = selected.includes(viewport);
        return (
          <div key={viewport} className="rounded-xl border border-border px-3 py-3 text-sm">
            <label className="flex items-center justify-between gap-3">
              <span>{viewport === "fluid700" ? VIEWPORTS.fluid700.label : formatViewport(viewport)}</span>
              <input type="checkbox" checked={checked} onChange={() => onToggle(viewport)} aria-label={VIEWPORTS[viewport].label} />
            </label>
            {viewport === "fluid700" && checked ? (
              <label className="mt-3 grid gap-1 text-sm">
                Width, from {FLUID_WIDTH_MIN} to {FLUID_WIDTH_MAX}. Height stays {FLUID_HEIGHT}.
                <Input
                  type="number"
                  min={FLUID_WIDTH_MIN}
                  max={FLUID_WIDTH_MAX}
                  value={fluidWidth}
                  onChange={(event) => onFluidWidth(Number(event.target.value))}
                />
              </label>
            ) : null}
          </div>
        );
      })}
      <p className="text-sm text-muted-foreground">The last size uses a width you choose between {FLUID_WIDTH_MIN} and {FLUID_WIDTH_MAX}, at {FLUID_HEIGHT}px tall. The default width is {DEFAULT_FLUID_WIDTH}.</p>
    </div>
  );
}
