// Shared in-memory cookie store standing in for next/headers cookies() in integration tests. The
// real @supabase/ssr cookie encoding runs against it, so a signed-in test session is genuine.
export const jar = new Map<string, string>();

export const requestHeaders = new Headers();

export function clearRequestState() {
  jar.clear();
  for (const key of [...requestHeaders.keys()]) requestHeaders.delete(key);
}
