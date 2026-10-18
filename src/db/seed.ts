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
    slug: "creatina-monohidratada-300g",
    name: "Creatina Monohidratada 300g",
    category: "creatina",
    brand: "MTZ Lab",
    description:
      "Creatina monohidratada micronizada de alta pureza. Apoya la fuerza y la potencia en entrenamientos de alta intensidad. 60 servicios de 5g.",
    isNew: true,
    variants: [
      { sku: "CRE-MONO-300", label: "300g - Sin sabor", priceCents: 2890000, stock: 40 },
      { sku: "CRE-MONO-1K", label: "1kg - Sin sabor", priceCents: 7990000, stock: 15 },
    ],
  },
  {
    slug: "creatina-micronizada-500g",
    name: "Creatina Micronizada 500g",
    category: "creatina",
    brand: "MTZ Lab",
    description: "Creatina micronizada que se disuelve mejor. 100 servicios de 5g.",
    variants: [{ sku: "CRE-MICRO-500", label: "500g - Sin sabor", priceCents: 4290000, stock: 25 }],
  },
  {
    slug: "creatina-hcl-120-caps",
    name: "Creatina HCL 120 cápsulas",
    category: "creatina",
    brand: "MTZ Lab",
    description: "Creatina HCL en cápsulas, cómoda para llevar al gimnasio.",
    variants: [{ sku: "CRE-HCL-120", label: "120 cápsulas", priceCents: 3590000, stock: 18 }],
  },
  {
    slug: "whey-protein-1kg",
    name: "Whey Protein 1kg",
    category: "proteinas",
    brand: "MTZ Lab",
    description:
      "Proteína de suero de leche concentrada con 24g de proteína por servicio. Ideal después de entrenar.",
    isNew: true,
    variants: [
      { sku: "WHEY-1K-CHOC", label: "1kg - Chocolate", priceCents: 4990000, stock: 30 },
      { sku: "WHEY-1K-VAIN", label: "1kg - Vainilla", priceCents: 4990000, stock: 22 },
      { sku: "WHEY-1K-FRUT", label: "1kg - Frutilla", priceCents: 4990000, stock: 12 },
    ],
  },
  {
    slug: "whey-protein-2kg",
    name: "Whey Protein 2kg",
    category: "proteinas",
    brand: "MTZ Lab",
    description: "El tamaño ahorro de nuestra Whey Protein. 66 servicios de 30g.",
    variants: [
      { sku: "WHEY-2K-CHOC", label: "2kg - Chocolate", priceCents: 8990000, stock: 14 },
      { sku: "WHEY-2K-VAIN", label: "2kg - Vainilla", priceCents: 8990000, stock: 10 },
    ],
  },
  {
    slug: "proteina-vegana-900g",
    name: "Proteína Vegana 900g",
    category: "proteinas",
    brand: "MTZ Lab",
    description: "Mezcla de proteína de arveja y arroz, sin lácteos. 22g de proteína por servicio.",
    variants: [{ sku: "VEG-900-CHOC", label: "900g - Chocolate", priceCents: 5290000, stock: 9 }],
  },
  {
    slug: "caseina-900g",
    name: "Caseína 900g",
    category: "proteinas",
    brand: "MTZ Lab",
    description: "Proteína de absorción lenta, pensada para antes de dormir.",
    variants: [{ sku: "CAS-900-VAIN", label: "900g - Vainilla", priceCents: 5590000, stock: 8 }],
  },
  {
    slug: "pre-entreno-explosive-300g",
    name: "Pre-Entreno Explosive 300g",
    category: "pre-entrenos",
    brand: "MTZ Lab",
    description: "Energía, foco y bombeo para tus sesiones más exigentes. 30 servicios.",
    isNew: true,
    variants: [
      { sku: "PRE-EXP-FRUT", label: "300g - Frutos rojos", priceCents: 3890000, stock: 20 },
      { sku: "PRE-EXP-LIMA", label: "300g - Limón", priceCents: 3890000, stock: 16 },
    ],
  },
  {
    slug: "beta-alanina-200g",
    name: "Beta-Alanina 200g",
    category: "pre-entrenos",
    brand: "MTZ Lab",
    description: "Aminoácido que retrasa la fatiga en series de alta repetición.",
    variants: [{ sku: "BETA-200", label: "200g - Sin sabor", priceCents: 2790000, stock: 17 }],
  },
  {
    slug: "cafeina-200mg-90-caps",
    name: "Cafeína 200mg x 90 cápsulas",
    category: "pre-entrenos",
    brand: "MTZ Lab",
    description: "Cafeína anhidra en cápsulas para un impulso de energía medido.",
    variants: [{ sku: "CAF-200-90", label: "90 cápsulas", priceCents: 1890000, stock: 28 }],
  },
  {
    slug: "shaker-600ml",
    name: "Shaker 600ml",
    category: "accesorios",
    brand: "MTZ Sport",
    description: "Shaker con mezclador metálico y tapa antiderrames. Libre de BPA.",
    variants: [
      { sku: "SHK-600-NEG", label: "600ml - Negro", priceCents: 890000, stock: 50 },
      { sku: "SHK-600-LIM", label: "600ml - Lima", priceCents: 890000, stock: 35 },
    ],
  },
  {
    slug: "cinturon-levantamiento",
    name: "Cinturón de levantamiento",
    category: "accesorios",
    brand: "MTZ Sport",
    description: "Cinturón de cuero reforzado para sentadillas y peso muerto.",
    variants: [
      { sku: "CIN-M", label: "Talle M", priceCents: 2490000, stock: 6 },
      { sku: "CIN-L", label: "Talle L", priceCents: 2490000, stock: 6 },
    ],
  },
  {
    slug: "barritas-proteicas-x12",
    name: "Barritas proteicas x12",
    category: "accesorios",
    brand: "MTZ Lab",
    description: "Caja de 12 barritas con 20g de proteína. Un snack que suma al objetivo.",
    variants: [
      { sku: "BAR-12-CHOC", label: "Caja x12 - Chocolate", priceCents: 2990000, stock: 24 },
    ],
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
      { sku: "WHEY-1K-CHOC", label: "1x Whey Protein 1kg Chocolate" },
      { sku: "CRE-MONO-300", label: "1x Creatina Monohidratada 300g" },
      { sku: "SHK-600-NEG", label: "1x Shaker 600ml" },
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
      { sku: "WHEY-2K-CHOC", label: "1x Whey Protein 2kg Chocolate" },
      { sku: "PRE-EXP-FRUT", label: "1x Pre-Entreno Explosive 300g" },
      { sku: "BETA-200", label: "1x Beta-Alanina 200g" },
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
        primaryImageUrl: `/products/${p.category}.webp`,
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
        primaryImageUrl: "/products/combos.webp",
        seoTitle: c.name,
        seoDescription: `${c.name}: llevá todo junto y ahorrá.`,
      })
      .onConflictDoNothing({ target: schema.combo.slug })
      .returning({ id: schema.combo.id });
    await db
      .update(schema.combo)
      .set({ primaryImageUrl: "/products/combos.webp" })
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
      headline: "Suplementos para entrenar en serio",
      subtext: "Entrega en Castelar y Zona Oeste, o retirá en el local.",
      ctaText: "Ver productos",
      ctaLink: "/productos",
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
