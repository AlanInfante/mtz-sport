import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createServerClient } from "@supabase/ssr";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { adminUser } from "../../src/db/schema.ts";
import { resetDb, testDb, testSql } from "../support/db.ts";
import { type FakeUser, startFakeSupabaseAuth } from "../support/fake-supabase-auth.ts";

// In-memory cookie jar standing in for next/headers cookies() — the real Supabase client and the
// real @supabase/ssr cookie encoding run against it.
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => {
      jar.set(name, value);
    },
  }),
}));

// connection() only means something inside a Next.js request; outside one it must be a no-op.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

const ADMIN: FakeUser = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "admin@mtzsport.test",
  password: "correct-horse",
};
const STRANGER: FakeUser = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "stranger@mtzsport.test",
  password: "battery-staple",
};

let server: Server;
let supabaseUrl: string;

async function signInAs(user: FakeUser) {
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
  expect(error).toBeNull();
}

describe("admin session accessor and guard", () => {
  beforeAll(async () => {
    server = await startFakeSupabaseAuth({ port: 0, users: [ADMIN, STRANGER] });
    supabaseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", supabaseUrl);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  });

  beforeEach(async () => {
    jar.clear();
    await resetDb();
    await testDb.insert(adminUser).values({ id: ADMIN.id, email: ADMIN.email });
  });

  afterAll(async () => {
    server.close();
    await testSql.end();
  });

  it("returns the actor id and email for a valid session with an admin_user row", async () => {
    const { getAdminSession } = await import("../../src/server/auth/session.ts");
    await signInAs(ADMIN);
    expect(await getAdminSession()).toEqual({ id: ADMIN.id, email: ADMIN.email });
  });

  it("returns null for a valid session with no admin_user row", async () => {
    const { getAdminSession } = await import("../../src/server/auth/session.ts");
    await signInAs(STRANGER);
    expect(await getAdminSession()).toBeNull();
  });

  it("returns null with no session at all", async () => {
    const { getAdminSession } = await import("../../src/server/auth/session.ts");
    expect(await getAdminSession()).toBeNull();
  });

  it("requireAdmin() throws the typed unauthorized error when there is no session", async () => {
    const { requireAdmin } = await import("../../src/server/auth/guard.ts");
    await expect(requireAdmin()).rejects.toMatchObject({
      ok: false,
      error: { code: "unauthorized" },
    });
  });

  it("requireAdmin() resolves with the admin when authorized", async () => {
    const { requireAdmin } = await import("../../src/server/auth/guard.ts");
    await signInAs(ADMIN);
    await expect(requireAdmin()).resolves.toEqual({ id: ADMIN.id, email: ADMIN.email });
  });

  it("withAdmin() returns the typed error result and never runs the action", async () => {
    const { withAdmin } = await import("../../src/server/auth/guard.ts");
    const action = vi.fn();
    const result = await withAdmin("test.action", action);
    expect(result).toMatchObject({ ok: false, error: { code: "unauthorized" } });
    expect(action).not.toHaveBeenCalled();
  });
});
