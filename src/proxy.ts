import { type NextRequest, NextResponse } from "next/server";

// Convenience layer only: a request to /admin/* without any Supabase session cookie is sent to the
// login page before anything renders. It is NEVER the guard — the admin layout and every admin
// Server Action verify the session and the admin_user row again (see src/server/auth/guard.ts).
const SESSION_COOKIE = /^sb-.+-auth-token(\.\d+)?$/;

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname !== "/admin/login") {
    const hasSession = request.cookies.getAll().some((cookie) => SESSION_COOKIE.test(cookie.name));
    if (!hasSession) {
      const login = request.nextUrl.clone();
      login.pathname = "/admin/login";
      login.search = "";
      login.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(login);
    }
  }

  // Expose the path to the admin layout, which cannot read it from the router.
  const headers = new Headers(request.headers);
  headers.set("x-pathname", pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/admin/:path*"],
};
