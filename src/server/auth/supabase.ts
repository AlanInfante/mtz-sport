import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getEnv } from "@/lib/env";

// Supabase is used ONLY for admin session handling (and Storage later) — never to query business
// tables. The session lives in an httpOnly cookie managed by @supabase/ssr.
export async function createSupabaseServerClient() {
  // Session reads are per-request by nature (token expiry compares against the current time), so
  // never let them run during prerendering / prefetch rendering.
  await connection();
  const cookieStore = await cookies();
  const env = getEnv();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component, where cookies are read-only. The session refresh is
          // handled by src/proxy.ts and by Server Actions, which can write cookies.
        }
      },
    },
  });
}
