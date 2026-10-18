import type { Metadata } from "next";
import { headers } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { resolveAdminAuth } from "@/server/auth/session";
import { signOutAction } from "./actions.ts";

// The panel is private, per-request and never cached; it blocks on the session on purpose so an
// unauthorised visitor gets a real HTTP redirect / 403 instead of a streamed 200.
export const instant = false;

export const metadata: Metadata = {
  title: { default: "Panel", template: "%s | Panel MTZ Sport" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = (await headers()).get("x-pathname") ?? "/admin";
  if (pathname === "/admin/login") return children;

  // First of two checks (every admin Server Action calls requireAdmin() again).
  const auth = await resolveAdminAuth();
  if (auth.status === "anonymous") redirect(`/admin/login?next=${encodeURIComponent(pathname)}`);
  if (auth.status === "forbidden") forbidden();

  return (
    <AdminShell email={auth.admin.email} signOut={signOutAction}>
      {children}
    </AdminShell>
  );
}
