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
    const res = NextResponse.json({ success: true, message: "Admin logged out." });
    clearAdminCookies(res);
    return res;
  }

  if (path === "admin/session" && request.method === "GET") {
    const hasAdminToken = Boolean(request.cookies.get(ADMIN_TOKEN_COOKIE)?.value);
    const hasAdminFlag = request.cookies.get(ADMIN_SESSION_COOKIE)?.value === "1";
    if (!hasAdminToken && !hasAdminFlag) {
      return NextResponse.json({ success: false, authenticated: false }, { status: 401 });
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
