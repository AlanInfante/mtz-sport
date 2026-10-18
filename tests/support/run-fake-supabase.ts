// Starts the Supabase Auth stand-in for the e2e run (Playwright webServer). Local/CI only.
import { E2E_ADMIN, E2E_STRANGER, FAKE_SUPABASE_PORT } from "./e2e-users.ts";
import { startFakeSupabaseAuth } from "./fake-supabase-auth.ts";

startFakeSupabaseAuth({ port: FAKE_SUPABASE_PORT, users: [E2E_ADMIN, E2E_STRANGER] }).then(() => {
  console.log(`Fake Supabase Auth listening on ${FAKE_SUPABASE_PORT}`);
});
