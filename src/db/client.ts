import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getEnv } from "@/lib/env";
import * as schema from "./schema.ts";

// Pooled connection used by the running app. Created lazily so importing this module (for
// example during `next build` page-data collection) never opens a socket by itself.
let sql: ReturnType<typeof postgres> | undefined;
let instance: ReturnType<typeof createDb> | undefined;

function createDb(client: ReturnType<typeof postgres>) {
  return drizzle(client, { schema });
}

export function getSql() {
  sql ??= postgres(getEnv().DATABASE_URL, { max: 10, prepare: false });
  return sql;
}

export function getDb() {
  instance ??= createDb(getSql());
  return instance;
}

export type Db = ReturnType<typeof getDb>;
