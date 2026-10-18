import { randomBytes } from "node:crypto";
import { and, asc, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { cart, cartLine, combo, product, variant } from "@/db/schema";
import { type CartLineView, type CartView, EMPTY_CART } from "@/lib/cart-view";
import { fail, ok } from "@/lib/result";

// Server-authoritative cart. The client sends only WHAT it wants (item id + quantity); prices,
// names and availability are always read from the database, so a tampered request can never
// change what something costs. Cookie handling lives in the Server Action wrappers; this module is
// the service layer and knows nothing about HTTP.

export const CART_TTL_DAYS = 14;
const MAX_QUANTITY_PER_LINE = 99;

const addSchema = z.object({
  cartToken: z.string().min(1).nullable().optional(),
  itemType: z.enum(["variant", "combo"]),
  itemId: z.uuid(),
  quantity: z.number().int().min(1).max(MAX_QUANTITY_PER_LINE),
});

const updateSchema = z.object({
  cartToken: z.string().min(1).nullable().optional(),
  lineId: z.uuid(),
  quantity: z.number().int().min(1).max(MAX_QUANTITY_PER_LINE),
});

const removeSchema = z.object({
  cartToken: z.string().min(1).nullable().optional(),
  lineId: z.uuid(),
});

function newToken() {
  return randomBytes(24).toString("base64url");
}

function expiryFromNow() {
  return new Date(Date.now() + CART_TTL_DAYS * 24 * 60 * 60 * 1000);
}

type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** The live cart for a token, or null when there is no token, no such cart, or it expired. */
export async function findCartByToken(token: string | null | undefined) {
  if (!token) return null;
  const [row] = await getDb()
    .select()
    .from(cart)
    .where(and(eq(cart.sessionToken, token), gt(cart.expiresAt, new Date())))
    .limit(1);
  return row ?? null;
}

async function createCart(tx: Tx) {
  const [created] = await tx
    .insert(cart)
    .values({ sessionToken: newToken(), expiresAt: expiryFromNow() })
    .returning();
  if (!created) throw new Error("failed to create cart");
  return created;
}

/** Cart for this token (locked for the transaction), creating a fresh one when it is missing or expired. */
async function lockOrCreateCart(tx: Tx, token: string | null | undefined) {
  if (token) {
    const [existing] = await tx
      .select()
      .from(cart)
      .where(and(eq(cart.sessionToken, token), gt(cart.expiresAt, new Date())))
      .for("update")
      .limit(1);
    if (existing) return existing;
  }
  return createCart(tx);
}

type Purchasable = { available: number; purchasable: boolean };

async function lookupItem(
  tx: Tx,
  itemType: "variant" | "combo",
  itemId: string,
): Promise<Purchasable | null> {
  if (itemType === "variant") {
    const [row] = await tx
      .select({
        isActive: variant.isActive,
        stockQuantity: variant.stockQuantity,
        stockReserved: variant.stockReserved,
        isPublished: product.isPublished,
        deletedAt: product.deletedAt,
      })
      .from(variant)
      .innerJoin(product, eq(product.id, variant.productId))
      .where(eq(variant.id, itemId));
    if (!row) return null;
    return {
      available: row.stockQuantity - row.stockReserved,
      purchasable: row.isActive && row.isPublished && row.deletedAt === null,
    };
  }
  const [row] = await tx
    .select({
      isPublished: combo.isPublished,
      deletedAt: combo.deletedAt,
      stockQuantity: combo.stockQuantity,
      stockReserved: combo.stockReserved,
    })
    .from(combo)
    .where(eq(combo.id, itemId));
  if (!row) return null;
  return {
    available: row.stockQuantity - row.stockReserved,
    purchasable: row.isPublished && row.deletedAt === null,
  };
}

function units(count: number): string {
  return count === 1 ? "1 unidad" : `${count} unidades`;
}

function stockMessage(available: number, inCart = 0): string {
  if (available <= 0) return "Este producto se quedó sin stock.";
  if (inCart > 0) {
    const remaining = Math.max(0, available - inCart);
    return remaining === 0
      ? `Ya tenés en el carrito todas las unidades disponibles (${units(available)}).`
      : `Ya tenés ${units(inCart)} en el carrito. Solo podés sumar ${units(remaining)} más.`;
  }
  return `Solo quedan ${units(available)} disponibles.`;
}

async function summarize(cartId: string) {
  const view = await getCartTotals(cartId);
  return { itemCount: view.itemCount, totalCents: view.totalCents };
}

export async function addToCart(input: unknown) {
  const parsed = addSchema.safeParse(input);
  if (!parsed.success) {
    return fail("validation", parsed.error.issues[0]?.message ?? "Datos inválidos");
  }
  const { cartToken, itemType, itemId, quantity } = parsed.data;

  const outcome = await getDb().transaction(async (tx) => {
    const item = await lookupItem(tx, itemType, itemId);
    if (!item) return { kind: "not_found" as const };
    if (!item.purchasable) return { kind: "unavailable" as const };

    const theCart = await lockOrCreateCart(tx, cartToken);
    const itemColumn = itemType === "variant" ? cartLine.variantId : cartLine.comboId;
    const [existing] = await tx
      .select()
      .from(cartLine)
      .where(and(eq(cartLine.cartId, theCart.id), eq(itemColumn, itemId)))
      .limit(1);

    const wanted = (existing?.quantity ?? 0) + quantity;
    // Informational check; the atomic stock reservation happens at checkout.
    if (wanted > item.available) {
      return { kind: "stock" as const, available: item.available, inCart: existing?.quantity ?? 0 };
    }
    if (wanted > MAX_QUANTITY_PER_LINE) return { kind: "max" as const };

    if (existing) {
      await tx
        .update(cartLine)
        .set({ quantity: wanted, updatedAt: new Date() })
        .where(eq(cartLine.id, existing.id));
    } else {
      await tx.insert(cartLine).values({
        cartId: theCart.id,
        variantId: itemType === "variant" ? itemId : null,
        comboId: itemType === "combo" ? itemId : null,
        quantity,
      });
    }
    await tx
      .update(cart)
      .set({ expiresAt: expiryFromNow(), updatedAt: new Date() })
      .where(eq(cart.id, theCart.id));
    return { kind: "ok" as const, cartId: theCart.id, token: theCart.sessionToken };
  });

  switch (outcome.kind) {
    case "not_found":
      return fail("not_found", "Ese producto ya no existe.");
    case "unavailable":
      return fail("not_available", "Ese producto ya no está disponible.");
    case "stock":
      return fail("insufficient_stock", stockMessage(outcome.available, outcome.inCart));
    case "max":
      return fail(
        "validation",
        `Podés llevar hasta ${MAX_QUANTITY_PER_LINE} unidades por producto.`,
      );
    case "ok":
      return ok({ cartToken: outcome.token, ...(await summarize(outcome.cartId)) });
  }
}

export async function updateCartLine(input: unknown) {
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) {
    return fail("validation", parsed.error.issues[0]?.message ?? "Datos inválidos");
  }
  const { cartToken, lineId, quantity } = parsed.data;
  const theCart = await findCartByToken(cartToken);
  if (!theCart) return fail("not_found", "Tu carrito expiró. Volvé a agregar los productos.");

  const outcome = await getDb().transaction(async (tx) => {
    const [line] = await tx
      .select()
      .from(cartLine)
      .where(and(eq(cartLine.id, lineId), eq(cartLine.cartId, theCart.id)))
      .for("update");
    if (!line) return { kind: "not_found" as const };

    const itemType = line.variantId ? "variant" : "combo";
    const itemId = line.variantId ?? line.comboId;
    if (!itemId) return { kind: "not_found" as const };
    const item = await lookupItem(tx, itemType, itemId);
    if (!item?.purchasable) return { kind: "unavailable" as const };
    if (quantity > item.available) return { kind: "stock" as const, available: item.available };

    await tx
      .update(cartLine)
      .set({ quantity, updatedAt: new Date() })
      .where(eq(cartLine.id, line.id));
    await tx
      .update(cart)
      .set({ expiresAt: expiryFromNow(), updatedAt: new Date() })
      .where(eq(cart.id, theCart.id));
    return { kind: "ok" as const };
  });

  switch (outcome.kind) {
    case "not_found":
      return fail("not_found", "Ese producto no está en tu carrito.");
    case "unavailable":
      return fail("not_available", "Ese producto ya no está disponible.");
    case "stock":
      return fail("insufficient_stock", stockMessage(outcome.available));
    case "ok":
      return ok(await summarize(theCart.id));
  }
}

export async function removeCartLine(input: unknown) {
  const parsed = removeSchema.safeParse(input);
  if (!parsed.success) {
    return fail("validation", parsed.error.issues[0]?.message ?? "Datos inválidos");
  }
  const { cartToken, lineId } = parsed.data;
  const theCart = await findCartByToken(cartToken);
  if (!theCart) return ok({ itemCount: 0, totalCents: 0 });

  await getDb()
    .delete(cartLine)
    .where(and(eq(cartLine.id, lineId), eq(cartLine.cartId, theCart.id)));
  await getDb().update(cart).set({ updatedAt: new Date() }).where(eq(cart.id, theCart.id));
  return ok(await summarize(theCart.id));
}

/**
 * The cart as it stands right now: every figure is recomputed from the catalog tables on every
 * call. Lines whose item is no longer sellable stay visible (flagged) but add nothing to the total.
 */
export async function getCartTotals(cartId: string): Promise<CartView> {
  const rows = await getDb()
    .select({
      lineId: cartLine.id,
      quantity: cartLine.quantity,
      variantId: cartLine.variantId,
      comboId: cartLine.comboId,
      optionLabel: variant.optionLabel,
      variantPrice: variant.priceCents,
      variantCurrency: variant.currency,
      variantActive: variant.isActive,
      variantStock: variant.stockQuantity,
      variantReserved: variant.stockReserved,
      productName: product.name,
      productSlug: product.slug,
      productImage: product.primaryImageUrl,
      productPublished: product.isPublished,
      productDeletedAt: product.deletedAt,
      comboName: combo.name,
      comboSlug: combo.slug,
      comboImage: combo.primaryImageUrl,
      comboPrice: combo.priceCents,
      comboCurrency: combo.currency,
      comboPublished: combo.isPublished,
      comboDeletedAt: combo.deletedAt,
      comboStock: combo.stockQuantity,
      comboReserved: combo.stockReserved,
    })
    .from(cartLine)
    .leftJoin(variant, eq(variant.id, cartLine.variantId))
    .leftJoin(product, eq(product.id, variant.productId))
    .leftJoin(combo, eq(combo.id, cartLine.comboId))
    .where(eq(cartLine.cartId, cartId))
    .orderBy(asc(cartLine.createdAt), asc(cartLine.id));

  const lines: CartLineView[] = [];
  for (const row of rows) {
    if (row.variantId) {
      const available = (row.variantStock ?? 0) - (row.variantReserved ?? 0);
      const sellable =
        Boolean(row.variantActive) &&
        Boolean(row.productPublished) &&
        row.productDeletedAt === null;
      const unit = row.variantPrice ?? 0;
      lines.push({
        id: row.lineId,
        itemType: "variant",
        itemId: row.variantId,
        name: row.productName ?? "Producto",
        optionLabel: row.optionLabel,
        href: `/producto/${row.productSlug ?? ""}`,
        imageUrl: row.productImage,
        unitPriceCents: unit,
        currency: row.variantCurrency ?? "ARS",
        quantity: row.quantity,
        lineTotalCents: unit * row.quantity,
        available,
        purchasable: sellable && available >= row.quantity,
      });
    } else if (row.comboId) {
      const available = (row.comboStock ?? 0) - (row.comboReserved ?? 0);
      const sellable = Boolean(row.comboPublished) && row.comboDeletedAt === null;
      const unit = row.comboPrice ?? 0;
      lines.push({
        id: row.lineId,
        itemType: "combo",
        itemId: row.comboId,
        name: row.comboName ?? "Combo",
        optionLabel: null,
        href: `/combo/${row.comboSlug ?? ""}`,
        imageUrl: row.comboImage,
        unitPriceCents: unit,
        currency: row.comboCurrency ?? "ARS",
        quantity: row.quantity,
        lineTotalCents: unit * row.quantity,
        available,
        purchasable: sellable && available >= row.quantity,
      });
    }
  }

  if (lines.length === 0) return EMPTY_CART;
  return {
    lines,
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
    totalCents: lines
      .filter((line) => line.purchasable)
      .reduce((sum, line) => sum + line.lineTotalCents, 0),
    currency: lines[0]?.currency ?? "ARS",
  };
}

/** Cart view for a cookie token; the empty cart when there is no live cart. */
export async function getCartViewByToken(token: string | null | undefined): Promise<CartView> {
  const theCart = await findCartByToken(token);
  if (!theCart) return EMPTY_CART;
  return getCartTotals(theCart.id);
}
