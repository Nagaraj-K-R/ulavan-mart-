import { NextResponse } from "next/server";

export function middleware(request) {
  const { method, nextUrl } = request;
  const pathname = nextUrl.pathname;
  const time = new Date().toLocaleTimeString();
  const referer = request.headers.get("referer") || "direct";

  if (pathname.startsWith("/api/")) {
    console.log(
      `\x1b[36m[API REQUEST]\x1b[0m ${time} | \x1b[33m${method}\x1b[0m ${pathname}${nextUrl.search} (From: ${referer})`
    );
    return NextResponse.next();
  }

  console.log(
    `\x1b[32m[PAGE VISIT]\x1b[0m  ${time} | \x1b[33m${method}\x1b[0m ${pathname} (Referer: ${referer})`
  );

  const hasUserToken = request.cookies
    .getAll()
    .some(
      (c) =>
        (c.name === "ulavan_auth_token" || c.name.startsWith("ulavan_auth_token__")) &&
        Boolean(c.value)
    );
  const hasUserSession =
    hasUserToken && request.cookies.get("ulavan_session")?.value === "1";
  const hasAdminToken = Boolean(request.cookies.get("ulavan_admin_token")?.value);
  const hasAdminSession =
    hasAdminToken && request.cookies.get("ulavan_admin_session")?.value === "1";

  const isRsc =
    request.headers.get("rsc") === "1" ||
    Boolean(request.headers.get("next-router-state-tree")) ||
    Boolean(request.headers.get("next-router-prefetch"));
  const secFetchMode = request.headers.get("sec-fetch-mode") || "";
  const secFetchSite = request.headers.get("sec-fetch-site") || "";
  const refererHeader = request.headers.get("referer") || "";
  let isSameOriginReferer = false;
  if (refererHeader) {
    try {
      isSameOriginReferer = new URL(refererHeader).origin === nextUrl.origin;
    } catch {
      isSameOriginReferer = false;
    }
  }
  const rawActivePath = request.cookies.get("ulavan_active_path")?.value || "";
  const activePath = rawActivePath ? decodeURIComponent(rawActivePath) : "";

  const isDirectAddressBarNav =
    !isRsc &&
    (secFetchMode === "navigate" || secFetchMode === "") &&
    !isSameOriginReferer &&
    (secFetchSite === "none" || !refererHeader) &&
    activePath !== pathname;

  // Protect Admin routes (except /admin/login)
  if (pathname.startsWith("/admin")) {
    if (!pathname.startsWith("/admin/login") && (!hasAdminSession || isDirectAddressBarNav)) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    return NextResponse.next();
  }

  // Validate dynamic product/seller IDs strictly to block tampered URLs
  const VALID_ID_RE = /^[A-Za-z0-9_-]{1,80}$/;
  const isValidDynamicRoute = (path, prefix) => {
    if (!path.startsWith(prefix)) return false;
    const rest = path.slice(prefix.length);
    if (!rest || rest.includes("/")) return false;
    try {
      return VALID_ID_RE.test(decodeURIComponent(rest));
    } catch {
      return false;
    }
  };
  const isBuyerExploreRoute =
    pathname === "/buyer/explore" ||
    isValidDynamicRoute(pathname, "/buyer/explore/product/");

  // Protect Buyer, Seller, Onboarding & Get Started routes with HttpOnly token + session cookies
  // and block direct URL-bar /<directory> access on both local and Vercel
  if (
    pathname.startsWith("/buyer") ||
    pathname.startsWith("/seller") ||
    pathname.startsWith("/onboarding") ||
    pathname.startsWith("/get-started")
  ) {
    if (!hasUserSession || isDirectAddressBarNav) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    // Block tampered/malformed product IDs or seller query params immediately to /login
    if (
      pathname.startsWith("/buyer/product/") &&
      !isValidDynamicRoute(pathname, "/buyer/product/")
    ) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (pathname.startsWith("/buyer/explore/") && !isBuyerExploreRoute) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (pathname.startsWith("/buyer/seller-products")) {
      const sellerParam = nextUrl.searchParams.get("seller");
      if (sellerParam && !VALID_ID_RE.test(sellerParam)) {
        return NextResponse.redirect(new URL("/login", request.url));
      }
    }

    // Strict active-portal URL lock: any cross-portal or unauthorized URL attempt redirects to /login
    const rawRoleCookie = request.cookies.get("ulavan_role")?.value || "";
    const activePortal = decodeURIComponent(rawRoleCookie).trim().toLowerCase();

    if (pathname.startsWith("/buyer")) {
      if (activePortal === "seller" || activePortal === "seller_home") {
        return NextResponse.redirect(new URL("/login", request.url));
      }
      if (activePortal === "buyer_explore" && !isBuyerExploreRoute) {
        return NextResponse.redirect(new URL("/login", request.url));
      }
    }

    if (pathname.startsWith("/seller")) {
      if (activePortal === "buyer" || activePortal === "buyer_explore") {
        return NextResponse.redirect(new URL("/login", request.url));
      }
      if (activePortal === "seller_home" && pathname !== "/seller/home" && pathname !== "/seller") {
        return NextResponse.redirect(new URL("/login", request.url));
      }
    }

    return NextResponse.next();
  }

  return NextResponse.next();
}

// Ignore static asset noise like _next/static, images, fonts, favicon
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2?)$).*)",
  ],
};
