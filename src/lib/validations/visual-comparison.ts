import { z } from "zod";
import { VIEWPORT_NAMES } from "@/lib/domain";
import { httpUrl } from "@/lib/validations/schemas";

export const visualComparisonInputSchema = z
  .object({
    figmaUrl: z.string().trim().min(1, "Figma design URL is required.").max(2000),
    nodeId: z.string().trim().max(128).optional().default(""),
    websiteUrl: httpUrl,
    viewports: z.array(z.enum(VIEWPORT_NAMES)).min(1, "Choose at least one viewport.").max(VIEWPORT_NAMES.length),
    fluidWidth: z.number().int().min(320, "Width must be from 320 to 768.").max(768, "Width must be from 320 to 768.").optional(),
  })
  .superRefine((value, ctx) => {
    if (new Set(value.viewports).size !== value.viewports.length) {
      ctx.addIssue({
        code: "custom",
        path: ["viewports"],
        message: "Viewports must be unique.",
      });
    }
  });

export type VisualComparisonInput = z.infer<typeof visualComparisonInputSchema>;
