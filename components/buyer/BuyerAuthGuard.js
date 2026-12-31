"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getSellerVerificationState,
  logoutSession,
  setActivePortal,
  setSessionUser,
} from "@/services/sessionAuth";
import { getTabHeaders } from "@/services/tabSession";

export default function BuyerAuthGuard({ children }) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let active = true;

    const verifyAuth = async () => {
      try {
        const res = await fetch("/api/user/me", {
          headers: getTabHeaders({
            "Cache-Control": "no-cache, no-store, must-revalidate",
          }),
          credentials: "same-origin",
          cache: "no-store",
        }).catch(() => null);

        if (!res || res.status === 401) {
          await logoutSession();
          router.replace("/login");
          return;
        }

        if (res.ok) {
          const json = await res.json().catch(() => null);
          const u = json?.data || json?.user || json || null;
          if (u && typeof u === "object") {
            setSessionUser(u);
            const path = typeof window !== "undefined" ? window.location.pathname : "";
            const isExploreRoute =
              path === "/buyer/explore" ||
              /^\/buyer\/explore\/product\/[A-Za-z0-9_-]{1,80}$/.test(path);
            const sellerState = getSellerVerificationState(u);

            // Reject malformed product IDs immediately to /login
            if (
              path.startsWith("/buyer/product/") &&
              !/^\/buyer\/product\/[A-Za-z0-9_-]{1,80}$/.test(path)
            ) {
              router.replace("/login");
              return;
            }
            if (path.startsWith("/buyer/explore/") && !isExploreRoute) {
              router.replace("/login");
              return;
            }

            // If user is NOT a paid buyer, block direct access to paid /buyer routes
            if (!u.buyerPaid) {
              if (sellerState.isActiveSeller && !isExploreRoute) {
                router.replace("/login");
                return;
              }
              if (!isExploreRoute) {
                router.replace("/login");
                return;
              }
            }
          }
        }

        if (active) setAuthorized(true);
      } catch {
        if (active) router.replace("/login");
      }
    };

    verifyAuth();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <>
      {!authorized && (
        <div className="fixed inset-0 z-[9999] bg-[#F4FCEB] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full text-center shadow-sm border border-[#D5E8C8]">
            <div className="w-10 h-10 border-4 border-[#174B35] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm font-bold text-[#0B3C26]">Checking login session...</p>
          </div>
        </div>
      )}
      <div className={authorized ? undefined : "invisible pointer-events-none h-0 overflow-hidden"}>
        {children}
      </div>
    </>
  );
}

