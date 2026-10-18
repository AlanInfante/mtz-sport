import { randomBytes } from "node:crypto";
import {
  category,
  order,
  orderLine,
  payment,
  product,
  reservation,
  variant,
} from "../../src/db/schema.ts";
import { testDb } from "./db.ts";

/** A published product with one variant, ready to be sold in a test. */
export async function makeSellableVariant(
  options: { sku?: string; stock?: number; priceCents?: number } = {},
) {
  const sku = options.sku ?? `SKU-${randomBytes(3).toString("hex")}`;
  const [cat] = await testDb
    .insert(category)
    .values({ name: `Cat ${sku}`, slug: `cat-${sku.toLowerCase()}` })
    .returning();
  const [prod] = await testDb
    .insert(product)
    .values({
      categoryId: cat?.id ?? "",
      name: `Producto ${sku}`,
      slug: `prod-${sku.toLowerCase()}`,
      isPublished: true,
    })
    .returning();
  const [row] = await testDb
    .insert(variant)
    .values({
      productId: prod?.id ?? "",
      sku,
      optionLabel: "unico",
      priceCents: options.priceCents ?? 100000,
      stockQuantity: options.stock ?? 10,
    })
    .returning();
  if (!row) throw new Error("variant not created");
  return row;
}

type OrderOptions = {
  status?: string;
  mode?: "pickup" | "local_delivery";
  paymentMethod?: "cash" | "mercadopago";
  customerName?: string;
  /** What the order holds in stock: nothing, a live hold, or an already committed sale. */
  stock?: "none" | "held" | "committed";
  quantity?: number;
  variantId?: string;
  createdAt?: Date;
  /** Payment row to create: defaults to a pending one; null creates none at all. */
  payment?: { status: string; providerPaymentId?: string | null; amountCents?: number } | null;
};

/** Inserts an order (with one line and, optionally, its stock reservation) directly. */
export async function makeOrder(options: OrderOptions = {}) {
  const quantity = options.quantity ?? 1;
  const [created] = await testDb
    .insert(order)
    .values({
      publicToken: randomBytes(12).toString("base64url"),
      customerName: options.customerName ?? "Cliente Test",
      phone: "1155550000",
      fulfillmentMode: options.mode ?? "pickup",
      deliveryAddress: options.mode === "local_delivery" ? "Calle 1, Castelar" : null,
      paymentMethod: options.paymentMethod ?? "cash",
      status: options.status ?? "pending_payment",
      totalCents: 100000 * quantity,
      createdAt: options.createdAt,
    })
    .returning();
  if (!created) throw new Error("order not created");

  await testDb.insert(orderLine).values({
    orderId: created.id,
    itemType: "variant",
    itemId: options.variantId ?? "00000000-0000-4000-8000-000000000000",
    nameSnapshot: "Producto de prueba — unico",
    unitPriceCents: 100000,
    currency: "ARS",
    quantity,
  });
  if (options.payment !== null) {
    await testDb.insert(payment).values({
      orderId: created.id,
      provider: options.paymentMethod === "mercadopago" ? "mercadopago" : "cash",
      status: options.payment?.status ?? "pending",
      providerPaymentId: options.payment?.providerPaymentId ?? null,
      amountCents: options.payment?.amountCents ?? 100000 * quantity,
      currency: "ARS",
    });
  }

  if (options.variantId && options.stock && options.stock !== "none") {
    await testDb.insert(reservation).values({
      orderId: created.id,
      variantId: options.variantId,
      quantity,
      expiresAt: new Date(Date.now() + 15 * 60_000),
      committedAt: options.stock === "committed" ? new Date() : null,
    });
  }
  return created;
}
