"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/server/auth/supabase";
import { withActionLogging } from "@/server/observability/actions";
import { logger } from "@/server/observability/logger";
import { safeNextPath } from "./next-path.ts";

export type LoginState = { error: string } | null;

// One message for every failure so the form never reveals whether an email exists.
const GENERIC_ERROR = "Email o contraseña incorrectos.";

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export async function loginAction(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const outcome = await withActionLogging("admin.login", async () => {
    const parsed = loginSchema.safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
    });
    if (!parsed.success) {
      logger.annotate({ outcome: "rejected" });
      return "failed" as const;
    }

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) {
      logger.annotate({ outcome: "rejected" });
      return "failed" as const;
    }
    return "signed_in" as const;
  });

  if (outcome === "failed") return { error: GENERIC_ERROR };
  redirect(safeNextPath(formData.get("next")));
}
