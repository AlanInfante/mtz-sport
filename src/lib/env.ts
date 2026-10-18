import { z } from "zod";

// Single point of process.env access for application code. Each variable is required from the
// build step named in blueprint §10 ("Requerida desde el paso"); later tasks extend the schema
// below as their step is reached, so an early checkout never fails on a variable it does not use.
const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  // Step 1
  DATABASE_URL: z.string().min(1),
  MERCADOPAGO_ACCESS_TOKEN: z.string().min(1),
  // Step 3 (admin auth)
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  // Step 5 (public catalog / SEO) and step 11 (WhatsApp)
  NEXT_PUBLIC_SITE_URL: z.url(),
  NEXT_PUBLIC_WHATSAPP_NUMBER: z.string().regex(/^\d{8,15}$/, "digits only, with country code"),
  // Step 7 (checkout, payments, cron)
  MERCADOPAGO_WEBHOOK_SECRET: z.string().min(1),
  CRON_SECRET: z.string().min(16, "CRON_SECRET must be at least 16 characters"),
  // Step 10 (Search Console + GA4)
  GOOGLE_SITE_VERIFICATION: z.string().min(1),
  NEXT_PUBLIC_GA_MEASUREMENT_ID: z
    .string()
    .regex(/^G-[A-Z0-9]+$/, "expected a GA4 id like G-XXXXXXXXXX"),
  // Step 12 (error tracking) — all optional: without a DSN the tracker is simply off.
  SENTRY_DSN: z.preprocess(emptyToUndefined, z.url().optional()),
  SENTRY_ENVIRONMENT: z.preprocess(emptyToUndefined, z.string().optional()),
  SENTRY_RELEASE: z.preprocess(emptyToUndefined, z.string().optional()),
  VERCEL_GIT_COMMIT_SHA: z.preprocess(emptyToUndefined, z.string().optional()),
  GITHUB_SHA: z.preprocess(emptyToUndefined, z.string().optional()),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function getEnv(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new Error(`Invalid or missing environment variables: ${names.join(", ")}`);
  }
  cached = parsed.data;
  return cached;
}

/** The build identifier errors are tagged with: the git commit SHA of the deployed build. */
export function getRelease(): string {
  const env = getEnv();
  return env.SENTRY_RELEASE ?? env.VERCEL_GIT_COMMIT_SHA ?? env.GITHUB_SHA ?? "dev";
}
