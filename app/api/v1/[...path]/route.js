import { NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_TOKEN_COOKIE,
  clearAdminCookies,
  proxyBackendRequest,
} from "@/services/serverProxy";

async function proxyV1Request(request, { params }) {
  const resolvedParams = await params;
  const pathParts = resolvedParams.path || [];
  const path = pathParts.join("/");
  const url = new URL(request.url);

  if (path === "admin/logout") {
    // SECURITY (M-04): Restrict logout strictly to POST to prevent GET logout CSRF
    if (request.method !== "POST") {
      return NextResponse.json(
        { success: false, message: "Method Not Allowed. Use POST to log out." },
        { status: 405, headers: { Allow: "POST" } }
      );
    }
    const res = NextResponse.json({ success: true, message: "Admin logged out." });
    clearAdminCookies(res);
    return res;
  }

  if (path === "admin/session" && request.method === "GET") {
    const hasAdminToken = Boolean(request.cookies.get(ADMIN_TOKEN_COOKIE)?.value);
    const hasAdminFlag = request.cookies.get(ADMIN_SESSION_COOKIE)?.value === "1";
    if (!hasAdminToken || !hasAdminFlag) {
      return NextResponse.json({ success: false, authenticated: false }, { status: 401 });
    }
    // SECURITY (M-04): Verify actual Admin JWT signature/expiry against backend /admin/me
    const checkRes = await proxyBackendRequest(request, {
      targetPaths: "/api/v1/admin/me",
      isAdminScope: true,
      authMode: "none",
    });
    if (!checkRes.ok) {
      const denied = NextResponse.json({ success: false, authenticated: false }, { status: 401 });
      clearAdminCookies(denied);
      return denied;
    }
    return NextResponse.json({ success: true, authenticated: true });
  }

  const isAdminScope = path === "admin" || path.startsWith("admin/");
  const isAdminLogin = request.method === "POST" && path === "admin/login";

  return proxyBackendRequest(request, {
    targetPaths: `/api/v1/${path}${url.search}`,
    isAdminScope,
    authMode: isAdminLogin ? "admin" : "none",
  });
}

export const GET = proxyV1Request;
export const POST = proxyV1Request;
export const PUT = proxyV1Request;
export const PATCH = proxyV1Request;
export const DELETE = proxyV1Request;
export const OPTIONS = proxyV1Request;
