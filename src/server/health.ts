import { getSql } from "@/db/client";

// Deep health check: a real round trip to Postgres, not just "the process is alive".
export async function checkDatabase(): Promise<boolean> {
  try {
    const rows = await getSql()`select 1 as ok`;
    return rows[0]?.ok === 1;
  } catch {
    return false;
  }
}
