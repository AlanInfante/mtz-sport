import { revalidateTag } from "next/cache";

/**
 * Every catalog mutation calls this so the public PLP/PDP (cached under the "catalog" tag) reflect
 * the change immediately instead of waiting for the 300s revalidation cycle. `expire: 0` means a
 * stale page is never served after an admin edit.
 */
export function invalidateCatalog() {
  revalidateTag("catalog", { expire: 0 });
}
