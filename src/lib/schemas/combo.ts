import { z } from "zod";
import { slugSchema } from "./catalog.ts";

const optionalText = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((value) => (value ? value : null));

// Note what is NOT here: savings and stock. Savings are computed on the server from the linked
// variants, and the combo's stock changes only through the audited stock adjustment.
export const comboInputSchema = z.object({
  name: z.string().trim().min(1, "Ingresá un nombre"),
  slug: slugSchema,
  priceCents: z
    .number("Ingresá el precio")
    .int("El precio no es válido")
    .positive("El precio debe ser mayor a 0"),
  primaryImageUrl: optionalText,
  seoTitle: optionalText,
  seoDescription: optionalText,
  isFeatured: z.boolean().default(false),
});

export type ComboInput = z.input<typeof comboInputSchema>;

export const comboItemSchema = z.object({
  variantId: z.uuid("Elegí un producto"),
  quantityLabel: z.string().trim().min(1, "Ingresá qué incluye (ej. 1x Creatina 300g)"),
});

export const comboItemsSchema = z.array(comboItemSchema).max(20, "Un combo admite hasta 20 ítems");

export type ComboItemInput = z.input<typeof comboItemSchema>;

/** "2x Whey 1kg" -> 2 ; anything without a leading "<n>x" counts as 1 unit. */
export function unitsFromLabel(label: string): number {
  const match = /^\s*(\d{1,3})\s*[x×]/i.exec(label);
  const units = match ? Number(match[1]) : 1;
  return units > 0 ? units : 1;
}
