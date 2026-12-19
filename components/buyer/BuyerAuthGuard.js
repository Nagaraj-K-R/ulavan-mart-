"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function BuyerAuthGuard({ children }) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let active = true;

    const verifyAuth = async () => {
      try {
        const token =
          sessionStorage.getItem("ulavan_auth_token") ||
          localStorage.getItem("ulavan_auth_token") ||
          sessionStorage.getItem("token") ||
          localStorage.getItem("token") ||
          "";

        if (!token) {
          router.replace("/login");
          return;
        }

        const res = await fetch("/api/user/me", {
          headers: {
            Authorization: `Bearer ${token}`,
            "Cache-Control": "no-cache, no-store, must-revalidate",
          },
          cache: "no-store",
        }).catch(() => null);

        if (res && res.status === 401) {
          sessionStorage.removeItem("ulavan_auth_token");
          sessionStorage.removeItem("ulavan_user");
          localStorage.removeItem("ulavan_auth_token");
          localStorage.removeItem("ulavan_user");
          router.replace("/login");
          return;
        }

        if (res && res.ok) {
          const json = await res.json().catch(() => null);
          const u = json?.data || json?.user || json || null;
          if (u && typeof u === "object") {
            sessionStorage.setItem("ulavan_user", JSON.stringify(u));
            if (!u.buyerPaid && typeof window !== "undefined" && window.location.pathname !== "/buyer/explore") {
              router.replace("/buyer/explore");
              return;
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

