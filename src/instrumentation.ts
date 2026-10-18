// Runs once when the server boots. Validating env here makes a missing variable fail startup by
// name instead of surfacing as a broken payment call on the first request.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getEnv } = await import("./lib/env.ts");
    getEnv();
  }
}
