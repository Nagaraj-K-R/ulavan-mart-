import { NextResponse } from "next/server";
import {
  USER_ROLE_COOKIE,
  USER_TOKEN_COOKIE,
  extractSanitizedTabId,
  getBackendBase,
  getTabUserTokenCookieName,
} from "@/services/serverProxy";

function getCookieOpts(request, maxAge = 60 * 60 * 24 * 7) {
  const proto = request?.headers?.get("x-forwarded-proto") || "";
  const isHttps = proto === "https" || String(request?.url || "").startsWith("https://");
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isHttps,
    maxAge,
  };
}

function getRequestUserToken(request) {
  const tabId = extractSanitizedTabId(request);
  if (tabId) {
    const tabTok = request.cookies.get(getTabUserTokenCookieName(tabId))?.value;
    if (tabTok) return tabTok;
  }
  const primary = request.cookies.get(USER_TOKEN_COOKIE)?.value;
  if (primary) return primary;
  const fallback = request.cookies
    .getAll()
    .find((c) => c.name.startsWith(`${USER_TOKEN_COOKIE}__`) && Boolean(c.value))?.value;
  return fallback || "";
}

/**
 * POST /api/session/portal
 * Server-verified active portal lock cookie (`ulavan_role`).
 * Prevents typing /buyer or /seller URLs directly to jump between portals.
 */
export async function POST(request) {
  try {
    const token = getRequestUserToken(request);
    if (!token) {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const portal = String(body?.portal || "").trim().toLowerCase();
    const preview = Boolean(body?.preview);

    if (portal === "clear" || portal === "unassigned") {
      const res = NextResponse.json({ success: true, portal: "unassigned" });
      res.cookies.set(USER_ROLE_COOKIE, "", getCookieOpts(request, 0));
      return res;
    }

    if (portal !== "buyer" && portal !== "seller") {
      return NextResponse.json(
        { success: false, message: "Invalid portal value." },
        { status: 400 }
      );
    }

    // Verify real role entitlements from backend PostgreSQL — never trust client flags
    const backendBase = getBackendBase();
    const meRes = await fetch(`${backendBase}/api/v1/user/me`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "Cache-Control": "no-cache",
      },
      cache: "no-store",
    });

    if (!meRes.ok) {
      return NextResponse.json(
        { success: false, message: "Unable to verify user session." },
        { status: meRes.status === 401 ? 401 : 403 }
      );
    }

    const meJson = await meRes.json().catch(() => null);
    const u = meJson?.data || meJson?.user || meJson || {};

    const isBuyerActive = Boolean(u?.buyerPaid);
    const sellerNorm = String(u?.sellerStatus || u?.sellerData?.status || "").trim().toLowerCase();
    const isSellerActive = Boolean(
      u?.sellerPaid &&
        (u?.sellerApproved === true || sellerNorm === "approved" || sellerNorm === "active")
    );

    let nextCookieVal = "";
    if (portal === "buyer") {
      if (isBuyerActive) {
        nextCookieVal = "buyer";
      } else if (preview && !isSellerActive) {
        nextCookieVal = "buyer_explore";
      } else if (preview && isSellerActive) {
        // Seller-only accounts can only switch to Buyer via explicit preview/onboarding if allowed
        nextCookieVal = "buyer_explore";
      } else {
        return NextResponse.json(
          { success: false, message: "Buyer membership is required to enter Buyer Portal." },
          { status: 403 }
        );
      }
    } else if (portal === "seller") {
      if (isSellerActive) {
        nextCookieVal = "seller";
      } else if (preview) {
        nextCookieVal = "seller_home";
      } else {
        return NextResponse.json(
          { success: false, message: "Approved Seller membership is required to enter Seller Portal." },
          { status: 403 }
        );
      }
    }

    const res = NextResponse.json({ success: true, portal: nextCookieVal });
    res.cookies.set(USER_ROLE_COOKIE, nextCookieVal, getCookieOpts(request));
    return res;
  } catch {
    return NextResponse.json(
      { success: false, message: "Failed to update active portal lock." },
      { status: 500 }
    );
  }
}

