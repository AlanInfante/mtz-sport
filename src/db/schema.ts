// src/db/schema.ts — Drizzle ORM 0.45.4, dialecto postgresql
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

export const category = pgTable("category", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
  isComboCategory: boolean("is_combo_category").notNull().default(false),
  ...timestamps,
});

export const product = pgTable(
  "product",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => category.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description"),
    brand: text("brand"),
    primaryImageUrl: text("primary_image_url"),
    galleryUrls: text("gallery_urls").array().notNull().default(sql`'{}'::text[]`),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    isPublished: boolean("is_published").notNull().default(false),
    isNew: boolean("is_new").notNull().default(false),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => ({
    categoryIdx: index("idx_product_category_id").on(t.categoryId),
    publishedNewIdx: index("idx_product_is_published_is_new").on(t.isPublished, t.isNew),
  }),
);

export const variant = pgTable(
  "variant",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    sku: text("sku").notNull().unique(),
    optionLabel: text("option_label").notNull(),
    priceCents: integer("price_cents").notNull(),
    currency: text("currency").notNull().default("ARS"),
    stockQuantity: integer("stock_quantity").notNull().default(0),
    stockReserved: integer("stock_reserved").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    ...timestamps,
  },
  (t) => ({
    productIdx: index("idx_variant_product_id").on(t.productId),
    priceCheck: check("chk_variant_price_positive", sql`${t.priceCents} > 0`),
    stockCheck: check(
      "chk_variant_stock_nonneg",
      sql`${t.stockQuantity} >= 0 AND ${t.stockReserved} >= 0`,
    ),
    reservedLteCheck: check(
      "chk_variant_reserved_lte_stock",
      sql`${t.stockReserved} <= ${t.stockQuantity}`,
    ),
  }),
);

export const combo = pgTable(
  "combo",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    priceCents: integer("price_cents").notNull(),
    currency: text("currency").notNull().default("ARS"),
    stockQuantity: integer("stock_quantity").notNull().default(0),
    stockReserved: integer("stock_reserved").notNull().default(0),
    savingsCents: integer("savings_cents").notNull().default(0),
    primaryImageUrl: text("primary_image_url"),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    isPublished: boolean("is_published").notNull().default(false),
    isFeatured: boolean("is_featured").notNull().default(false),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => ({
    priceCheck: check("chk_combo_price_positive", sql`${t.priceCents} > 0`),
    stockCheck: check(
      "chk_combo_stock_nonneg",
      sql`${t.stockQuantity} >= 0 AND ${t.stockReserved} >= 0`,
    ),
    reservedLteCheck: check(
      "chk_combo_reserved_lte_stock",
      sql`${t.stockReserved} <= ${t.stockQuantity}`,
    ),
  }),
);

export const comboItem = pgTable(
  "combo_item",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    comboId: uuid("combo_id")
      .notNull()
      .references(() => combo.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => variant.id, { onDelete: "restrict" }),
    quantityLabel: text("quantity_label").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => ({
    comboIdx: index("idx_combo_item_combo_id").on(t.comboId),
  }),
);

export const customer = pgTable("customer", {
  id: uuid("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name"),
  phone: text("phone"),
  ...timestamps,
});

export const cart = pgTable("cart", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionToken: text("session_token").notNull().unique(),
  customerId: uuid("customer_id").references(() => customer.id, { onDelete: "set null" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ...timestamps,
});

export const cartLine = pgTable(
  "cart_line",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cartId: uuid("cart_id")
      .notNull()
      .references(() => cart.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id").references(() => variant.id),
    comboId: uuid("combo_id").references(() => combo.id),
    quantity: integer("quantity").notNull(),
    ...timestamps,
  },
  (t) => ({
    cartIdx: index("idx_cart_line_cart_id").on(t.cartId),
    qtyCheck: check("chk_cart_line_qty_positive", sql`${t.quantity} > 0`),
    exactlyOneCheck: check(
      "chk_cart_line_exactly_one_item",
      sql`num_nonnulls(${t.variantId}, ${t.comboId}) = 1`,
    ),
  }),
);

export const order = pgTable(
  "order",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    publicToken: text("public_token").notNull().unique(),
    customerId: uuid("customer_id").references(() => customer.id, { onDelete: "set null" }),
    customerName: text("customer_name").notNull(),
    phone: text("phone").notNull(),
    email: text("email"),
    fulfillmentMode: text("fulfillment_mode").notNull(),
    deliveryAddress: text("delivery_address"),
    paymentMethod: text("payment_method").notNull(),
    status: text("status").notNull().default("pending_payment"),
    totalCents: integer("total_cents").notNull(),
    currency: text("currency").notNull().default("ARS"),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => ({
    statusCreatedIdx: index("idx_order_status_created_at").on(t.status, t.createdAt),
    fulfillmentCheck: check(
      "chk_order_fulfillment_mode",
      sql`${t.fulfillmentMode} in ('pickup','local_delivery')`,
    ),
    paymentMethodCheck: check(
      "chk_order_payment_method",
      sql`${t.paymentMethod} in ('mercadopago','cash')`,
    ),
    statusCheck: check(
      "chk_order_status",
      sql`${t.status} in ('pending_payment','paid','preparing','ready','out_for_delivery','delivered','cancelled')`,
    ),
    totalCheck: check("chk_order_total_nonneg", sql`${t.totalCents} >= 0`),
  }),
);

export const orderLine = pgTable(
  "order_line",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => order.id, { onDelete: "restrict" }),
    itemType: text("item_type").notNull(),
    itemId: uuid("item_id").notNull(),
    nameSnapshot: text("name_snapshot").notNull(),
    unitPriceCents: integer("unit_price_cents").notNull(),
    currency: text("currency").notNull(),
    quantity: integer("quantity").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    itemTypeCheck: check("chk_order_line_item_type", sql`${t.itemType} in ('variant','combo')`),
    qtyCheck: check("chk_order_line_qty_positive", sql`${t.quantity} > 0`),
  }),
);

export const payment = pgTable("payment", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => order.id, { onDelete: "restrict" }),
  provider: text("provider").notNull().default("mercadopago"),
  providerPaymentId: text("provider_payment_id"),
  providerPreferenceId: text("provider_preference_id"),
  status: text("status").notNull(),
  amountCents: integer("amount_cents").notNull(),
  currency: text("currency").notNull(),
  ...timestamps,
});

export const paymentEvent = pgTable(
  "payment_event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    paymentId: uuid("payment_id").references(() => payment.id, { onDelete: "restrict" }),
    provider: text("provider").notNull().default("mercadopago"),
    providerEventId: text("provider_event_id").notNull(),
    eventType: text("event_type"),
    rawPayload: jsonb("raw_payload").notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    providerEventUnique: unique("uq_payment_event_provider_id").on(t.provider, t.providerEventId),
  }),
);

export const reservation = pgTable(
  "reservation",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cartId: uuid("cart_id").references(() => cart.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").references(() => order.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id").references(() => variant.id),
    comboId: uuid("combo_id").references(() => combo.id),
    quantity: integer("quantity").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    releasedAt: timestamp("released_at", { withTimezone: true }),
    committedAt: timestamp("committed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    expiresIdx: index("idx_reservation_expires_at").on(t.expiresAt),
    qtyCheck: check("chk_reservation_qty_positive", sql`${t.quantity} > 0`),
    exactlyOneCheck: check(
      "chk_reservation_exactly_one_item",
      sql`num_nonnulls(${t.variantId}, ${t.comboId}) = 1`,
    ),
  }),
);

export const adminUser = pgTable(
  "admin_user",
  {
    id: uuid("id").primaryKey(),
    email: text("email").notNull().unique(),
    name: text("name"),
    role: text("role").notNull().default("admin"),
    ...timestamps,
  },
  (t) => ({
    roleCheck: check("chk_admin_user_role", sql`${t.role} in ('admin')`),
  }),
);

export const banner = pgTable("banner", {
  id: uuid("id").primaryKey().defaultRandom(),
  imageUrl: text("image_url").notNull(),
  headline: text("headline").notNull(),
  subtext: text("subtext"),
  ctaText: text("cta_text"),
  ctaLink: text("cta_link"),
  sortOrder: integer("sort_order").notNull().default(0),
  activeFrom: timestamp("active_from", { withTimezone: true }),
  activeTo: timestamp("active_to", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
});

export const testimonial = pgTable(
  "testimonial",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    customerName: text("customer_name").notNull(),
    photoUrl: text("photo_url"),
    quote: text("quote").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    isPublished: boolean("is_published").notNull().default(true),
    ...timestamps,
  },
  (t) => ({
    publishedSortIdx: index("idx_testimonial_published_sort").on(t.isPublished, t.sortOrder),
  }),
);

export const blogPost = pgTable(
  "blog_post",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    body: text("body").notNull(),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    coverImageUrl: text("cover_image_url"),
    authorName: text("author_name").notNull().default("MTZ Sport"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => ({
    publishedIdx: index("idx_blog_post_published_at").on(t.publishedAt),
  }),
);

export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: uuid("actor_id")
    .notNull()
    .references(() => adminUser.id, { onDelete: "restrict" }),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: uuid("target_id").notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
