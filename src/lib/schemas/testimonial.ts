import { z } from "zod";

export const testimonialInputSchema = z.object({
  customerName: z.string().trim().min(1, "Ingresá el nombre del cliente").max(80),
  quote: z
    .string()
    .trim()
    .min(1, "Ingresá el testimonio")
    .max(600, "El testimonio es muy largo (máx. 600 caracteres)"),
  photoUrl: z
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
      "La foto debe ser una dirección https:// o un archivo del sitio",
    ),
  sortOrder: z.number().int().min(0).default(0),
  isPublished: z.boolean().default(true),
});

export type TestimonialInput = z.input<typeof testimonialInputSchema>;
