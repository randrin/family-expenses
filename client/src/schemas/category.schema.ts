import { z } from "zod";

export const categoryGroups = ["fixed", "flexible", "extra", "savings", "tontine", "investment", "income"] as const;
export type CategoryGroup = (typeof categoryGroups)[number];

export const categorySchema = z.object({
  name: z.string().trim().min(1, "validation.nameRequired"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "validation.color"),
  direction: z.enum(["in", "out"]),
  group: z.enum(categoryGroups).optional(),
});

export const subcategorySchema = z.object({
  name: z.string().trim().min(1, "validation.nameRequired"),
});

export type CategoryInput = z.infer<typeof categorySchema>;
export type SubcategoryInput = z.infer<typeof subcategorySchema>;
