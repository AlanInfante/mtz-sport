import { jar, requestHeaders } from "./cookie-jar.ts";

// Drop-in replacement for "next/headers" in tests:
//   vi.mock("next/headers", () => import("../support/mock-next-headers.ts"));
export async function cookies() {
  return {
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) as string } : undefined),
    set: (name: string, value: string) => {
      jar.set(name, value);
    },
  };
}

export async function headers() {
  return requestHeaders;
}
