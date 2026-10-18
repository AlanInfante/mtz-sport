"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/server/auth/supabase";
import { withActionLogging } from "@/server/observability/actions";

export async function signOutAction() {
  await withActionLogging("admin.sign_out", async () => {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  });
  redirect("/admin/login");
}
