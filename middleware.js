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

  const hasUserSession = request.cookies.get("ulavan_session")?.value === "1";
  const userRole = decodeURIComponent(
    request.cookies.get("ulavan_role")?.value || ""
  )
    .trim()
    .toLowerCase();
  const hasAdminSession =
    request.cookies.get("ulavan_admin_session")?.value === "1";

  // Protect Admin routes (except /admin/login)
  if (pathname.startsWith("/admin")) {
    if (!pathname.startsWith("/admin/login") && !hasAdminSession) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    return NextResponse.next();
  }

  // Protect Buyer routes
  if (pathname.startsWith("/buyer")) {
    if (!hasUserSession) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (userRole === "seller") {
      return NextResponse.redirect(new URL("/seller/home", request.url));
    }
    return NextResponse.next();
  }

  // Protect Seller routes
  if (pathname.startsWith("/seller")) {
    if (!hasUserSession) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (userRole === "buyer") {
      return NextResponse.redirect(new URL("/buyer", request.url));
    }
    return NextResponse.next();
  }

  // Protect Onboarding & Get Started routes
  if (pathname.startsWith("/onboarding") || pathname.startsWith("/get-started")) {
    if (!hasUserSession) {
      return NextResponse.redirect(new URL("/login", request.url));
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
