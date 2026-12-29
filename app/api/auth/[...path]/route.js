import { NextResponse } from "next/server";
import {
  clearAdminCookies,
  clearUserCookies,
  proxyBackendRequest,
} from "@/services/serverProxy";

async function proxyAuthRequest(request, { params }) {
  const resolvedParams = await params;
  const pathParts = resolvedParams.path || [];
  const path = pathParts.join("/");
  const url = new URL(request.url);

  if (path === "logout") {
    // SECURITY (M-04): Restrict logout strictly to POST to prevent GET logout CSRF
    if (request.method !== "POST") {
      return NextResponse.json(
        { success: false, message: "Method Not Allowed. Use POST to log out." },
        { status: 405, headers: { Allow: "POST" } }
      );
    }
    const res = NextResponse.json({ success: true, message: "Logged out." });
    clearUserCookies(res, request);
    clearAdminCookies(res);
    return res;
  }

  const isAuthTokenEndpoint =
    request.method === "POST" && (path === "login" || path === "email/verify" || path === "verify");

  return proxyBackendRequest(request, {
    targetPaths: `/api/auth/${path}${url.search}`,
    isAdminScope: false,
    authMode: isAuthTokenEndpoint ? "user" : "none",
  });
}

export const GET = proxyAuthRequest;
export const POST = proxyAuthRequest;
export const PUT = proxyAuthRequest;
export const PATCH = proxyAuthRequest;
export const DELETE = proxyAuthRequest;
export const OPTIONS = proxyAuthRequest;
