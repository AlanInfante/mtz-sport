import { type NextRequest, NextResponse } from "next/server";
import { publicSlugExists, type SluggedKind } from "@/server/catalog/slug-exists";

// Two jobs, both done before anything renders:
//  1. /admin/*  — convenience redirect to the login when no Supabase session cookie exists. It is
//     NEVER the guard: the admin layout and every admin Server Action verify the session and the
//     admin_user row again (see src/server/auth/guard.ts).
//  2. public detail routes — answer a real HTTP 404 for unknown slugs. With Cache Components the
//     page shell streams with status 200 before notFound() can run, which search engines would
//     treat as a soft 404.
const SESSION_COOKIE = /^sb-.+-auth-token(\.\d+)?$/;

const SLUG_ROUTES: { prefix: string; kind: SluggedKind }[] = [
  { prefix: "/producto/", kind: "product" },
  { prefix: "/combo/", kind: "combo" },
  { prefix: "/productos/", kind: "category" },
  { prefix: "/blog/", kind: "blog" },
];

function notFoundResponse(request: NextRequest) {
  // A path no route matches renders the app's not-found page with a genuine 404 status.
  return NextResponse.rewrite(new URL("/__not-found", request.url), { status: 404 });
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/admin")) {
    if (pathname !== "/admin/login") {
      const hasSession = request.cookies
        .getAll()
        .some((cookie) => SESSION_COOKIE.test(cookie.name));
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

  for (const { prefix, kind } of SLUG_ROUTES) {
    if (!pathname.startsWith(prefix)) continue;
    const slug = decodeURIComponent(pathname.slice(prefix.length)).replace(/\/+$/, "");
    if (slug && !slug.includes("/") && !(await publicSlugExists(kind, slug))) {
      return notFoundResponse(request);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/producto/:slug", "/combo/:slug", "/productos/:slug", "/blog/:slug"],
};
