import { NextResponse } from "next/server";

export const USER_TOKEN_COOKIE = "ulavan_auth_token";
export const ADMIN_TOKEN_COOKIE = "ulavan_admin_token";
export const USER_SESSION_COOKIE = "ulavan_session";
export const USER_ROLE_COOKIE = "ulavan_role";
export const ADMIN_SESSION_COOKIE = "ulavan_admin_session";
export const TAB_ID_HEADER = "x-ulavan-tab-id";

export function extractSanitizedTabId(request) {
  const raw = request?.headers?.get(TAB_ID_HEADER) || "";
  const clean = String(raw).trim();
  return /^[a-zA-Z0-9_-]{4,32}$/.test(clean) ? clean : "";
}

export function getTabUserTokenCookieName(tabId) {
  return tabId ? `${USER_TOKEN_COOKIE}__${tabId}` : USER_TOKEN_COOKIE;
}

export function getBackendBase() {
  const url =
    process.env.BACKEND_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:5000";
  return url ? url.trim().replace(/\/+$/, "") : "http://localhost:5000";
}

function getCookieOptions(request, { httpOnly = true, maxAge = 60 * 60 * 24 * 7 } = {}) {
  const proto = request?.headers?.get("x-forwarded-proto") || "";
  const isHttps = proto === "https" || String(request?.url || "").startsWith("https://");
  return {
    httpOnly,
    sameSite: "lax",
    path: "/",
    secure: isHttps,
    maxAge,
  };
}

export function clearUserCookies(response, request = null) {
  const expired = { path: "/", sameSite: "lax", maxAge: 0, httpOnly: true };
  const tabId = extractSanitizedTabId(request);
  if (tabId) {
    const tabCookieName = getTabUserTokenCookieName(tabId);
    response.cookies.set(tabCookieName, "", expired);
    const otherTabsActive = Boolean(
      request?.cookies
        ?.getAll()
        ?.some(
          (c) =>
            c.name.startsWith(`${USER_TOKEN_COOKIE}__`) &&
            c.name !== tabCookieName &&
            Boolean(c.value)
        )
    );
    if (!otherTabsActive) {
      response.cookies.set(USER_TOKEN_COOKIE, "", expired);
      response.cookies.set(USER_SESSION_COOKIE, "", expired);
      response.cookies.set(USER_ROLE_COOKIE, "", expired);
    }
    return response;
  }
  response.cookies.set(USER_TOKEN_COOKIE, "", expired);
  response.cookies.set(USER_SESSION_COOKIE, "", expired);
  response.cookies.set(USER_ROLE_COOKIE, "", expired);
  return response;
}

export function clearAdminCookies(response) {
  const expired = { path: "/", sameSite: "lax", maxAge: 0, httpOnly: true };
  response.cookies.set(ADMIN_TOKEN_COOKIE, "", expired);
  response.cookies.set(ADMIN_SESSION_COOKIE, "", expired);
  return response;
}

/**
 * Shared proxy helper that keeps JWT tokens inside HttpOnly cookies on the server boundary
 * so client-side JavaScript, localStorage, and sessionStorage never hold raw tokens.
 */
export async function proxyBackendRequest(
  request,
  { targetPaths, isAdminScope = false, authMode = "none" }
) {
  const backendBase = getBackendBase();

  if (!backendBase) {
    return NextResponse.json(
      {
        success: false,
        message:
          "Backend URL is not configured. Please define BACKEND_URL or NEXT_PUBLIC_API_URL in .env.local.",
      },
      { status: 503 }
    );
  }

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (!["host", "connection", "content-length", "cookie"].includes(lower)) {
      headers.set(key, value);
    }
  });

  const paths = Array.isArray(targetPaths) ? targetPaths : [targetPaths];
  const tabId = extractSanitizedTabId(request);
  const firstTabCookie = request.cookies
    .getAll()
    .find((c) => c.name.startsWith(`${USER_TOKEN_COOKIE}__`) && Boolean(c.value))?.value;
  const referer = request.headers.get("referer") || "";
  const isDocPreview = paths.some((p) => String(p).includes("/documents/"));

  if (!headers.has("authorization")) {
    let cookieToken = "";
    if (isAdminScope) {
      cookieToken = request.cookies.get(ADMIN_TOKEN_COOKIE)?.value || "";
    } else if (isDocPreview && referer.includes("/admin")) {
      cookieToken =
        request.cookies.get(ADMIN_TOKEN_COOKIE)?.value ||
        (tabId && request.cookies.get(getTabUserTokenCookieName(tabId))?.value) ||
        request.cookies.get(USER_TOKEN_COOKIE)?.value ||
        firstTabCookie ||
        "";
    } else {
      cookieToken =
        (tabId && request.cookies.get(getTabUserTokenCookieName(tabId))?.value) ||
        request.cookies.get(USER_TOKEN_COOKIE)?.value ||
        (isDocPreview ? firstTabCookie || request.cookies.get(ADMIN_TOKEN_COOKIE)?.value : "") ||
        "";
    }
    if (cookieToken) {
      headers.set("Authorization", `Bearer ${cookieToken}`);
    }
  }

  let body = undefined;
  if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) {
    try {
      const buffer = await request.arrayBuffer();
      if (buffer && buffer.byteLength > 0) {
        body = Buffer.from(buffer);
      }
    } catch {
      // Body empty or unreadable
    }
  }

  try {
    let res = null;
    for (let i = 0; i < paths.length; i += 1) {
      const targetUrl = `${backendBase}${paths[i]}`;
      const attempt = await fetch(targetUrl, {
        method: request.method,
        headers,
        body,
        redirect: "manual",
        cache: "no-store",
      });
      res = attempt;
      if (attempt.status !== 404 || i === paths.length - 1) {
        break;
      }
    }

    const responseHeaders = new Headers();
    res.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (
        !["content-encoding", "content-length", "transfer-encoding", "set-cookie"].includes(lower)
      ) {
        responseHeaders.set(key, value);
      }
    });

    if (authMode !== "none" && res.ok) {
      const json = await res.json().catch(() => null);
      if (json && typeof json === "object") {
        const token = json.token || json.accessToken || "";
        const sanitized = { ...json };
        delete sanitized.token;
        delete sanitized.accessToken;

        const nextRes = NextResponse.json(sanitized, {
          status: res.status,
          statusText: res.statusText,
          headers: responseHeaders,
        });

        if (token) {
          if (authMode === "admin") {
            nextRes.cookies.set(
              ADMIN_TOKEN_COOKIE,
              token,
              getCookieOptions(request, { httpOnly: true, maxAge: 60 * 60 * 24 })
            );
            nextRes.cookies.set(
              ADMIN_SESSION_COOKIE,
              "1",
              getCookieOptions(request, { httpOnly: true, maxAge: 60 * 60 * 24 })
            );
          } else {
            const roleVal = String(
              sanitized.user?.activeRole || sanitized.user?.role || "unassigned"
            )
              .trim()
              .toLowerCase();
            if (tabId) {
              nextRes.cookies.set(
                getTabUserTokenCookieName(tabId),
                token,
                getCookieOptions(request, { httpOnly: true, maxAge: 60 * 60 * 24 * 7 })
              );
              nextRes.cookies.set(USER_TOKEN_COOKIE, "", {
                path: "/",
                sameSite: "lax",
                maxAge: 0,
                httpOnly: true,
              });
            } else {
              nextRes.cookies.set(
                USER_TOKEN_COOKIE,
                token,
                getCookieOptions(request, { httpOnly: true, maxAge: 60 * 60 * 24 * 7 })
              );
            }
            nextRes.cookies.set(
              USER_SESSION_COOKIE,
              "1",
              getCookieOptions(request, { httpOnly: true, maxAge: 60 * 60 * 24 * 7 })
            );
            nextRes.cookies.set(
              USER_ROLE_COOKIE,
              encodeURIComponent(roleVal),
              getCookieOptions(request, { httpOnly: true, maxAge: 60 * 60 * 24 * 7 })
            );
          }
        }
        return nextRes;
      }
    }

    const responseData = await res.arrayBuffer();
    const nextRes = new NextResponse(responseData, {
      status: res.status,
      statusText: res.statusText,
      headers: responseHeaders,
    });

    if (res.status === 401) {
      if (isAdminScope) {
        clearAdminCookies(nextRes);
      } else if (paths[0]?.startsWith("/api/user") || paths[0]?.startsWith("/api/v1/user")) {
        clearUserCookies(nextRes, request);
      }
    }

    return nextRes;
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        message: `Unable to connect to backend server. Error: ${err.message}`,
      },
      { status: 502 }
    );
  }
}

