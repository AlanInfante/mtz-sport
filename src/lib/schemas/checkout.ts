import { z } from "zod";

// Shared by the checkout form (client-side feedback) and the Server Action (the real validation).
// There is deliberately NO price, total or discount field: those are never accepted from a client.

const phone = z
  .string()
  .trim()
  .transform((value) => value.replace(/[^\d+]/g, ""))
  .refine((value) => value.replace(/\D/g, "").length >= 8, "Ingresá un teléfono válido")
  .refine((value) => value.replace(/\D/g, "").length <= 15, "Ingresá un teléfono válido");

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

export const checkoutInputSchema = z
  .object({
    customerName: z.string().trim().min(2, "Ingresá tu nombre"),
    phone,
    email: z.preprocess(emptyToUndefined, z.email("Ingresá un email válido").optional()),
    fulfillmentMode: z.enum(["pickup", "local_delivery"], {
      error: "Elegí cómo querés recibir tu pedido",
    }),
    deliveryAddress: z.preprocess(emptyToUndefined, z.string().trim().min(5).max(300).optional()),
    paymentMethod: z.enum(["mercadopago", "cash"], { error: "Elegí cómo querés pagar" }),
    notes: z.preprocess(emptyToUndefined, z.string().trim().max(500).optional()),
  })
  .superRefine((value, ctx) => {
    if (value.fulfillmentMode === "local_delivery" && !value.deliveryAddress) {
      ctx.addIssue({
        code: "custom",
        path: ["deliveryAddress"],
        message: "Ingresá la dirección de entrega (Castelar o Zona Oeste)",
      });
    }
  });

export type CheckoutInput = z.input<typeof checkoutInputSchema>;
export type CheckoutData = z.output<typeof checkoutInputSchema>;
