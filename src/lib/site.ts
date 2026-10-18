import { getEnv } from "./env.ts";

export const SITE_NAME = "MTZ Sport";

/** Canonical origin without a trailing slash. */
export function siteUrl(): string {
  return getEnv().NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
}

/** Absolute canonical URL for a site path. Never carries query strings or session params. */
export function absoluteUrl(path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${siteUrl()}${clean}`;
}
