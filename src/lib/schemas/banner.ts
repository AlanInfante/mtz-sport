import { z } from "zod";

// Operators type dates in Argentina local time (datetime-local inputs have no zone), so a value
// like "2026-10-20T09:30" means 09:30 in Buenos Aires (UTC-3, no daylight saving).
const ARGENTINA_OFFSET = "-03:00";

export function parseArgentinaDateTime(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const withSeconds = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed) ? `${trimmed}:00` : trimmed;
  const date = new Date(
    /[zZ]|[+-]\d{2}:\d{2}$/.test(withSeconds) ? withSeconds : `${withSeconds}${ARGENTINA_OFFSET}`,
  );
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Date -> the value a datetime-local input expects, in Argentina time. */
export function toArgentinaInput(date: Date | null): string {
  if (!date) return "";
  const local = new Date(date.getTime() - 3 * 60 * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

const optionalText = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((value) => (value ? value : null));

/** A link that stays on the site ("/productos") or an absolute https URL. */
const linkSchema = z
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
    "El link debe empezar con / (ej. /combos) o con https://",
  );

const imageSchema = z
  .string()
  .trim()
  .min(1, "Cargá la imagen del banner")
  .refine(
    (value) =>
      (value.startsWith("/") && !value.startsWith("//")) || /^https:\/\/[^\s]+$/.test(value),
    "La imagen debe ser una dirección https:// o un archivo del sitio",
  );

const dateField = z
  .union([z.string(), z.date(), z.null()])
  .optional()
  .transform((value, ctx) => {
    if (value === undefined || value === null || value === "") return null;
    if (value instanceof Date) return value;
    const parsed = parseArgentinaDateTime(value);
    if (!parsed) {
      ctx.addIssue({ code: "custom", message: "Fecha inválida" });
      return z.NEVER;
    }
    return parsed;
  });

export const bannerInputSchema = z
  .object({
    imageUrl: imageSchema,
    headline: z.string().trim().min(1, "Ingresá el título del banner").max(120),
    subtext: optionalText,
    ctaText: optionalText,
    ctaLink: linkSchema,
    sortOrder: z.number().int().min(0).default(0),
    activeFrom: dateField,
    activeTo: dateField,
    isActive: z.boolean().default(true),
  })
  .superRefine((value, ctx) => {
    if (value.activeFrom && value.activeTo && value.activeTo <= value.activeFrom) {
      ctx.addIssue({
        code: "custom",
        path: ["activeTo"],
        message: "La fecha de fin tiene que ser posterior a la de inicio",
      });
    }
    if (value.ctaText && !value.ctaLink) {
      ctx.addIssue({
        code: "custom",
        path: ["ctaLink"],
        message: "Si el botón tiene texto, necesita un link",
      });
    }
  });

export type BannerInput = z.input<typeof bannerInputSchema>;
