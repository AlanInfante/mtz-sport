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

// Empty text boxes arrive as "" from forms; store them as NULL.
const optionalText = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((value) => (value ? value : null));

export const productInputSchema = z.object({
  categoryId: z.uuid("Elegí una categoría"),
  name: z.string().trim().min(1, "Ingresá un nombre"),
  slug: slugSchema,
  description: optionalText,
  brand: optionalText,
  primaryImageUrl: optionalText,
  seoTitle: optionalText,
  seoDescription: optionalText,
  isNew: z.boolean().default(false),
});

export type ProductInput = z.input<typeof productInputSchema>;
/** What the product form submits: the schema's parsed output (blank optional fields become null). */
export type ProductData = z.output<typeof productInputSchema>;

export const variantInputSchema = z.object({
  sku: z.string().trim().min(1, "Ingresá un SKU"),
  optionLabel: z.string().trim().min(1, "Ingresá la presentación (ej. 300g - Chocolate)"),
  priceCents: z
    .number("Ingresá el precio")
    .int("El precio no es válido")
    .positive("El precio debe ser mayor a 0"),
  stockQuantity: z
    .number("Ingresá el stock")
    .int()
    .min(0, "El stock no puede ser negativo")
    .default(0),
  isActive: z.boolean().default(true),
});

export type VariantInput = z.input<typeof variantInputSchema>;

// Stock of an existing variant changes only through adjustStock() (audited), never through edits.
export const variantUpdateSchema = variantInputSchema.omit({ stockQuantity: true });
