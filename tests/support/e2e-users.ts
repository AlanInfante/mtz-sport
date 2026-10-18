import type { FakeUser } from "./fake-supabase-auth.ts";

// Identities known to the local Supabase Auth stand-in used by the e2e suite (see
// tests/support/run-fake-supabase.ts). The admin has an admin_user row; the stranger does not.
export const E2E_ADMIN: FakeUser = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  email: "admin@mtzsport.test",
  password: "e2e-admin-password",
};

export const E2E_STRANGER: FakeUser = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  email: "stranger@mtzsport.test",
  password: "e2e-stranger-password",
};

export const FAKE_SUPABASE_PORT = 54330;
