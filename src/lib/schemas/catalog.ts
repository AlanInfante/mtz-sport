import { z } from "zod";
import { SLUG_PATTERN } from "../slug.ts";

// Shared by the admin forms (client-side feedback) and the Server Actions (the real validation).
export const slugSchema = z
  .string()
  .trim()
  .min(1, "Ingresá un slug")
  .regex(SLUG_PATTERN, "Usá solo minúsculas, números y guiones (ej. creatina-300g)");

export const categoryInputSchema = z.object({
  name: z.string().trim().min(1, "Ingresá un nombre"),
  slug: slugSchema,
  sortOrder: z.number().int().min(0).default(0),
  isComboCategory: z.boolean().default(false),
});

export type CategoryInput = z.input<typeof categoryInputSchema>;
