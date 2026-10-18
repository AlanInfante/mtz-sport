import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { adminUser } from "@/db/schema";
import { createSupabaseServerClient } from "./supabase.ts";

export type AdminSession = { id: string; email: string };

export type AdminAuthState =
  | { status: "anonymous" }
  | { status: "forbidden"; userId: string }
  | { status: "admin"; admin: AdminSession };

/**
 * Resolves who is calling. A valid Supabase session alone proves identity, not authority: the
 * role lives in the mirrored `admin_user` row, so a session without that row is "forbidden".
 */
export async function resolveAdminAuth(): Promise<AdminAuthState> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { status: "anonymous" };

  const [row] = await getDb()
    .select({ id: adminUser.id, email: adminUser.email })
    .from(adminUser)
    .where(eq(adminUser.id, data.user.id))
    .limit(1);
  if (!row) return { status: "forbidden", userId: data.user.id };
  return { status: "admin", admin: { id: row.id, email: row.email } };
}

/** The only session accessor: the admin's id and email, or null. */
export async function getAdminSession(): Promise<AdminSession | null> {
  const state = await resolveAdminAuth();
  return state.status === "admin" ? state.admin : null;
}
