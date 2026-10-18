import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createServerClient } from "@supabase/ssr";
import { vi } from "vitest";
import { adminUser } from "../../src/db/schema.ts";
import { jar } from "./cookie-jar.ts";
import { testDb } from "./db.ts";
import { type FakeUser, startFakeSupabaseAuth } from "./fake-supabase-auth.ts";

export const TEST_ADMIN: FakeUser = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "admin@mtzsport.test",
  password: "correct-horse",
};

let server: Server | undefined;
let supabaseUrl = "";

/** Starts the local Supabase Auth stand-in and points the app's env at it. */
export async function startAuthServer(users: FakeUser[] = [TEST_ADMIN]) {
  server = await startFakeSupabaseAuth({ port: 0, users });
  supabaseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", supabaseUrl);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key");
}

export function stopAuthServer() {
  server?.close();
  server = undefined;
}

/** Signs in through the real Supabase client; the session lands in the shared cookie jar. */
export async function signInAs(user: FakeUser = TEST_ADMIN) {
  const writer = createServerClient(supabaseUrl, "anon-key", {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (all) => {
        for (const { name, value } of all) jar.set(name, value);
      },
    },
  });
  const { error } = await writer.auth.signInWithPassword({
    email: user.email,
    password: user.password,
  });
  if (error) throw error;
}

/** Inserts the admin_user mirror row and signs the admin in. */
export async function signInAsAdmin() {
  await testDb
    .insert(adminUser)
    .values({ id: TEST_ADMIN.id, email: TEST_ADMIN.email })
    .onConflictDoNothing({ target: adminUser.id });
  await signInAs(TEST_ADMIN);
}
