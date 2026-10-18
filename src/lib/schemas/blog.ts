import { z } from "zod";
import { parseArgentinaDateTime } from "./banner.ts";
import { slugSchema } from "./catalog.ts";

const optionalText = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((value) => (value ? value : null));

const publishedAt = z
  .union([z.string(), z.date(), z.null()])
  .optional()
  .transform((value, ctx) => {
    if (value === undefined || value === null || value === "") return null;
    if (value instanceof Date) return value;
    const parsed = parseArgentinaDateTime(value);
    if (!parsed) {
      ctx.addIssue({ code: "custom", message: "Fecha de publicación inválida" });
      return z.NEVER;
    }
    return parsed;
  });

export const blogPostInputSchema = z.object({
  title: z.string().trim().min(1, "Ingresá el título del post").max(160),
  slug: slugSchema,
  body: z.string().trim().min(1, "Escribí el contenido del post"),
  seoTitle: optionalText,
  seoDescription: optionalText,
  coverImageUrl: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((value) => (value ? value : null))
    .refine(
      (value) =>
        value === null ||
        (value.startsWith("/") && !value.startsWith("//")) ||
        /^https:\/\/[^\s]+$/.test(value),
      "La imagen debe ser una dirección https:// o un archivo del sitio",
    ),
  authorName: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((value) => (value ? value : "MTZ Sport")),
  publishedAt,
});

export type BlogPostInput = z.input<typeof blogPostInputSchema>;
