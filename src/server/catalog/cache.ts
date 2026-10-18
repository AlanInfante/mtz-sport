import { revalidateTag, updateTag } from "next/cache";

/**
 * Every catalog mutation calls this so the public PLP/PDP (cached under the "catalog" tag) reflect
 * the change immediately instead of waiting for the 300s revalidation cycle.
 *
 * `updateTag` is Next 16's read-your-own-writes primitive and only works inside a Server Action,
 * which is where every admin mutation runs; `revalidateTag` (`expire: 0`) covers any other caller.
 * Note: statically prerendered catalog pages are regenerated stale-while-revalidate, so the first
 * request right after an edit can still return the previous HTML while the new one is built; the
 * next request (a second later) has the change. Either way it never waits for the 300s cycle.
 */
export function invalidateCatalog() {
  try {
    updateTag("catalog");
  } catch {
    revalidateTag("catalog", { expire: 0 });
    return;
  }
  revalidateTag("catalog", { expire: 0 });
}
