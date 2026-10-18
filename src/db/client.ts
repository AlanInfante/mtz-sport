import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getEnv } from "@/lib/env";

// Pooled connection used by the running app. Created lazily so importing this module (for
// example during `next build` page-data collection) never opens a socket by itself.
let sql: ReturnType<typeof postgres> | undefined;
let instance: ReturnType<typeof drizzle> | undefined;

export function getSql() {
  sql ??= postgres(getEnv().DATABASE_URL, { max: 10, prepare: false });
  return sql;
}

export function getDb() {
  instance ??= drizzle(getSql());
  return instance;
}
