// Seed script — standalone (`pnpm db:seed`), so it loads .env itself. Idempotent: every row is
// keyed by its slug/sku and inserted with ON CONFLICT DO NOTHING, so re-running changes nothing.

import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.ts";

try {
  process.loadEnvFile();
} catch {
  // CI provides real environment variables directly
}

type Db = ReturnType<typeof drizzle<typeof schema>>;

type VariantSeed = { sku: string; label: string; priceCents: number; stock: number };
type ProductSeed = {
  slug: string;
  name: string;
  category: string;
  brand: string;
  /** Pack shot in public/products/, without the .webp; falls back to the category's picture. */
  image?: string;
  description: string;
  isNew?: boolean;
  variants: VariantSeed[];
};

const categories = [
  { slug: "creatina", name: "Creatina", sortOrder: 1 },
  { slug: "proteinas", name: "Proteínas", sortOrder: 2 },
  { slug: "pre-entrenos", name: "Pre-entrenos", sortOrder: 3 },
  { slug: "accesorios", name: "Accesorios", sortOrder: 4 },
  { slug: "combos", name: "Combos", sortOrder: 5, isComboCategory: true },
];

const products: ProductSeed[] = [
  {
    slug: "creatina-monohidrato-star-nutrition",
    name: "Creatina Monohidrato Star Nutrition",
    category: "creatina",
    brand: "Star Nutrition",
    image: "star-creatina-300",
    description:
      "Creatina monohidrato ultramicronizada, 100% pura. Apoya la fuerza y la potencia en entrenamientos de alta intensidad. 60 servicios de 5g en el pote de 300g.",
    isNew: true,
    variants: [
      { sku: "CRE-MONO-300", label: "300g - Sin sabor", priceCents: 2890000, stock: 40 },
      { sku: "CRE-MONO-1K", label: "1kg - Sin sabor", priceCents: 7990000, stock: 15 },
    ],
  },
  {
    slug: "creatina-creapure-ena",
    name: "Creatina Monohidrato Creapure ENA",
    category: "creatina",
    brand: "ENA Sport",
    image: "ena-creapure",
    description:
      "Creatina monohidrato Creapure®, de origen alemán y 100% pura. Se disuelve fácil y no tiene sabor.",
    variants: [{ sku: "CRE-MICRO-500", label: "300g - Sin sabor", priceCents: 4290000, stock: 25 }],
  },
  {
    slug: "creatina-micronizada-gentech",
    name: "Creatina Micronizada Gentech",
    category: "creatina",
    brand: "Gentech",
    image: "gentech-creatina-250",
    description: "Creatina monohidrato micronizada en doypack de 250g. Producto oficial de AFA.",
    variants: [{ sku: "CRE-HCL-120", label: "250g - Sin sabor", priceCents: 3590000, stock: 18 }],
  },
  {
    slug: "whey-protein-premium-gentech",
    name: "Whey Protein Premium Gentech",
    category: "proteinas",
    brand: "Gentech",
    image: "gentech-whey-premium",
    description:
      "Concentrado de proteína de suero con 24g de proteína por servicio. Ideal después de entrenar.",
    isNew: true,
    variants: [
      { sku: "WHEY-1K-CHOC", label: "1kg - Chocolate", priceCents: 4990000, stock: 30 },
      { sku: "WHEY-1K-VAIN", label: "1kg - Vainilla", priceCents: 4990000, stock: 22 },
      { sku: "WHEY-1K-FRUT", label: "1kg - Frutilla", priceCents: 4990000, stock: 12 },
    ],
  },
  {
    slug: "platinum-whey-protein-star-nutrition",
    name: "Platinum Whey Protein Star Nutrition",
    category: "proteinas",
    brand: "Star Nutrition",
    image: "star-platinum-whey",
    description: "Proteína de suero de fórmula ultra concentrada. 30 servicios de 25g de proteína.",
    variants: [
      { sku: "WHEY-2K-CHOC", label: "2lb - Chocolate", priceCents: 8990000, stock: 14 },
      { sku: "WHEY-2K-VAIN", label: "2lb - Vainilla", priceCents: 8990000, stock: 10 },
    ],
  },
  {
    slug: "truemade-whey-protein-ena",
    name: "Truemade Whey Protein ENA",
    category: "proteinas",
    brand: "ENA Sport",
    image: "ena-truemade-whey",
    description:
      "La whey premium de ENA: proteína de suero con 25g por servicio y aminoácidos agregados.",
    variants: [{ sku: "VEG-900-CHOC", label: "2lb - Chocolate", priceCents: 5290000, stock: 9 }],
  },
  {
    slug: "100-whey-protein-ena",
    name: "100% Whey Protein ENA",
    category: "proteinas",
    brand: "ENA Sport",
    image: "ena-100-whey",
    description: "Proteína de suero para todos los días, con buen sabor y fácil de mezclar.",
    variants: [{ sku: "CAS-900-VAIN", label: "2lb - Vainilla", priceCents: 5590000, stock: 8 }],
  },
  {
    slug: "pre-war-ena",
    name: "Pre War ENA",
    category: "pre-entrenos",
    brand: "ENA Sport",
    image: "ena-pre-war",
    description:
      "Pre-entreno con beta-alanina y creatina: energía, foco y bombeo para tus sesiones más exigentes.",
    isNew: true,
    variants: [
      { sku: "PRE-EXP-FRUT", label: "400g - Fruit punch", priceCents: 3890000, stock: 20 },
      { sku: "PRE-EXP-LIMA", label: "400g - Limón", priceCents: 3890000, stock: 16 },
    ],
  },
  {
    slug: "beta-alanina-star-nutrition",
    name: "Beta Alanina Star Nutrition",
    category: "pre-entrenos",
    brand: "Star Nutrition",
    image: "star-beta-alanina",
    description:
      "Beta-alanina 100% pura que retrasa la fatiga en series de alta repetición. 150 servicios.",
    variants: [{ sku: "BETA-200", label: "300g - Sin sabor", priceCents: 2790000, stock: 17 }],
  },
  {
    slug: "pre-workout-wild-gentech",
    name: "Pre Workout Wild Gentech",
    category: "pre-entrenos",
    brand: "Gentech",
    image: "gentech-pre-workout-wild",
    description: "Pre-entreno para energía, foco y rendimiento en cada sesión.",
    variants: [{ sku: "CAF-200-90", label: "400g - Frutal", priceCents: 1890000, stock: 28 }],
  },
  {
    slug: "shaker-premium-ena",
    name: "Shaker Premium ENA",
    category: "accesorios",
    brand: "ENA Sport",
    image: "ena-shaker",
    description: "Shaker de acero con tapa antiderrames y pico con traba. Libre de BPA.",
    variants: [
      { sku: "SHK-600-NEG", label: "Blanco", priceCents: 890000, stock: 50 },
      { sku: "SHK-600-LIM", label: "Negro", priceCents: 890000, stock: 35 },
    ],
  },
  {
    slug: "cinturon-levantamiento",
    name: "Cinturón de levantamiento",
    category: "accesorios",
    brand: "MTZ Sport",
    image: "mtz-cinturon",
    description: "Cinturón de cuero reforzado para sentadillas y peso muerto.",
    variants: [
      { sku: "CIN-M", label: "Talle M", priceCents: 2490000, stock: 6 },
      { sku: "CIN-L", label: "Talle L", priceCents: 2490000, stock: 6 },
    ],
  },
  {
    slug: "snack-bar-gentech",
    name: "Snack Bar Gentech x10",
    category: "accesorios",
    brand: "Gentech",
    image: "gentech-snack-bar",
    description: "Caja de 10 barritas proteicas con fibra. Un snack que suma al objetivo.",
    variants: [{ sku: "BAR-12-CHOC", label: "Caja x10 - Brownie", priceCents: 2990000, stock: 24 }],
  },
];

const combos = [
  {
    slug: "combo-fuerza",
    name: "Combo Fuerza",
    priceCents: 8490000,
    savingsCents: 1180000,
    stock: 10,
    isFeatured: true,
    items: [
      { sku: "WHEY-1K-CHOC", label: "1x Whey Protein Premium Gentech 1kg Chocolate" },
      { sku: "CRE-MONO-300", label: "1x Creatina Monohidrato Star Nutrition 300g" },
      { sku: "SHK-600-NEG", label: "1x Shaker Premium ENA" },
    ],
  },
  {
    slug: "combo-volumen",
    name: "Combo Volumen",
    priceCents: 13990000,
    savingsCents: 1990000,
    stock: 6,
    isFeatured: true,
    items: [
      { sku: "WHEY-2K-CHOC", label: "1x Platinum Whey Protein Star Nutrition 2lb Chocolate" },
      { sku: "PRE-EXP-FRUT", label: "1x Pre War ENA Fruit punch" },
      { sku: "BETA-200", label: "1x Beta Alanina Star Nutrition 300g" },
    ],
  },
];

export async function seedDatabase(db: Db): Promise<void> {
  for (const c of categories) {
    await db
      .insert(schema.category)
      .values({
        slug: c.slug,
        name: c.name,
        sortOrder: c.sortOrder,
        isComboCategory: c.isComboCategory ?? false,
      })
      .onConflictDoNothing({ target: schema.category.slug });
  }
  const categoryRows = await db.select().from(schema.category);
  const categoryId = new Map(categoryRows.map((c) => [c.slug, c.id]));

  for (const p of products) {
    const catId = categoryId.get(p.category);
    if (!catId) throw new Error(`Unknown seed category ${p.category}`);
    await db
      .insert(schema.product)
      .values({
        slug: p.slug,
        name: p.name,
        categoryId: catId,
        brand: p.brand,
        description: p.description,
        isNew: p.isNew ?? false,
        isPublished: true,
        primaryImageUrl: `/products/${p.image ?? p.category}.webp`,
        seoTitle: p.name,
        seoDescription: p.description.slice(0, 155),
      })
      // Re-seeding never overwrites edits, but it does fill a missing image.
      .onConflictDoUpdate({
        target: schema.product.slug,
        set: {
          primaryImageUrl: sql`coalesce(${schema.product.primaryImageUrl}, excluded.primary_image_url)`,
        },
      });
  }
  const productRows = await db.select().from(schema.product);
  const productId = new Map(productRows.map((p) => [p.slug, p.id]));

  for (const p of products) {
    const pid = productId.get(p.slug);
    if (!pid) throw new Error(`Seed product ${p.slug} missing after insert`);
    for (const v of p.variants) {
      await db
        .insert(schema.variant)
        .values({
          productId: pid,
          sku: v.sku,
          optionLabel: v.label,
          priceCents: v.priceCents,
          stockQuantity: v.stock,
        })
        .onConflictDoNothing({ target: schema.variant.sku });
    }
  }
  const variantRows = await db.select().from(schema.variant);
  const variantId = new Map(variantRows.map((v) => [v.sku, v.id]));

  for (const c of combos) {
    const inserted = await db
      .insert(schema.combo)
      .values({
        slug: c.slug,
        name: c.name,
        priceCents: c.priceCents,
        savingsCents: c.savingsCents,
        stockQuantity: c.stock,
        isPublished: true,
        isFeatured: c.isFeatured,
        primaryImageUrl: `/products/${c.slug}.webp`,
        seoTitle: c.name,
        seoDescription: `${c.name}: llevá todo junto y ahorrá.`,
      })
      .onConflictDoNothing({ target: schema.combo.slug })
      .returning({ id: schema.combo.id });
    await db
      .update(schema.combo)
      .set({ primaryImageUrl: `/products/${c.slug}.webp` })
      .where(sql`${schema.combo.slug} = ${c.slug} and ${schema.combo.primaryImageUrl} is null`);
    const created = inserted[0];
    if (!created) continue; // combo already seeded, so are its items
    await db.insert(schema.comboItem).values(
      c.items.map((item, index) => {
        const vid = variantId.get(item.sku);
        if (!vid) throw new Error(`Unknown seed variant ${item.sku}`);
        return { comboId: created.id, variantId: vid, quantityLabel: item.label, sortOrder: index };
      }),
    );
  }

  const [banners, testimonials, posts] = await Promise.all([
    db.select({ id: schema.banner.id }).from(schema.banner).limit(1),
    db.select({ id: schema.testimonial.id }).from(schema.testimonial).limit(1),
    db.select({ id: schema.blogPost.id }).from(schema.blogPost).limit(1),
  ]);
  if (banners.length === 0) {
    await db.insert(schema.banner).values({
      imageUrl: "/banners/hero-placeholder.webp",
      headline: "Armá tu combo y ahorrá",
      subtext: "Creatina, proteína y accesorios juntos, a mejor precio que por separado.",
      ctaText: "Ver combos",
      ctaLink: "/combos",
      sortOrder: 0,
    });
  }
  if (testimonials.length === 0) {
    await db.insert(schema.testimonial).values({
      customerName: "Lucas M.",
      quote: "Pedí un viernes y el sábado ya estaba entrenando con todo. Atención de primera.",
      sortOrder: 0,
      isPublished: true,
    });
  }
  if (posts.length === 0) {
    await db.insert(schema.blogPost).values({
      title: "Cómo tomar creatina: guía para principiantes",
      slug: "como-tomar-creatina",
      body: [
        "La creatina monohidratada es uno de los suplementos más estudiados.",
        "",
        "## Dosis",
        "",
        "Con **3 a 5 gramos por día** alcanza. No hace falta una fase de carga.",
        "",
        "## Cuándo tomarla",
        "",
        "El momento del día importa menos que la constancia: tomala todos los días.",
      ].join("\n"),
      seoTitle: "Cómo tomar creatina",
      seoDescription: "Dosis, momento y mitos de la creatina monohidratada, explicado simple.",
      publishedAt: new Date("2026-01-15T12:00:00Z"),
    });
  }

  // Admin mirror row — only when the Supabase Auth user already exists (id provided out of band).
  const adminId = process.env.SEED_ADMIN_USER_ID;
  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  if (adminId && adminEmail) {
    await db
      .insert(schema.adminUser)
      .values({ id: adminId, email: adminEmail, name: "Admin" })
      .onConflictDoNothing({ target: schema.adminUser.id });
  }
}

async function main() {
  const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!url) {
    console.error("DIRECT_URL (or DATABASE_URL) is not set");
    process.exit(1);
  }
  const client = postgres(url, { max: 1 });
  try {
    await seedDatabase(drizzle(client, { schema }));
    console.log("Seed complete");
  } finally {
    await client.end();
  }
}

if (process.argv[1]?.endsWith("seed.ts")) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
