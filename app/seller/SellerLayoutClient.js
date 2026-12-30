"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import SellerTopNav from "@/components/seller/layout/SellerTopNav";
import SellerPreOnboardNav from "@/components/seller/layout/SellerPreOnboardNav";
import { SellerProvider } from "@/components/seller/layout/SellerContext";
import {
  useSessionUser,
  getSellerVerificationState,
  updateSessionUser,
  setActivePortal,
  logoutSession,
} from "@/services/sessionAuth";
import { getDynamicSellerProfile } from "@/services/sellerApi";
import { getTabHeaders } from "@/services/tabSession";

function SellerLayoutShell({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const isSellerHome = pathname === "/seller/home" || pathname === "/seller";
  const sessionUser = useSessionUser();
  const profile = getDynamicSellerProfile(sessionUser);

  const [liveUser, setLiveUser] = useState(null);
  const [portalVerified, setPortalVerified] = useState(false);
  const [enquiryCount, setEnquiryCount] = useState(0);
  const [notificationCount, setNotificationCount] = useState(0);

  const fetchVerification = useCallback(async () => {
    try {
      const headers = getTabHeaders({
        "Cache-Control": "no-cache, no-store, must-revalidate",
      });

      const [userRes, sellerRes, enqRes, notifRes] = await Promise.all([
        fetch("/api/user/me", { headers, credentials: "same-origin", cache: "no-store" }).catch(() => null),
        fetch("/api/v1/seller/profile", { headers, credentials: "same-origin", cache: "no-store" }).catch(() => null),
        fetch("/api/v1/seller/enquiries", { headers, credentials: "same-origin", cache: "no-store" }).catch(() => null),
        fetch("/api/v1/seller/notifications", { headers, credentials: "same-origin", cache: "no-store" }).catch(() => null),
      ]);

      if (enqRes && enqRes.ok) {
        const eJson = await enqRes.json().catch(() => null);
        const eRows = Array.isArray(eJson?.data) ? eJson.data : [];
        setEnquiryCount(eRows.length);
      }

      if (notifRes && notifRes.ok) {
        const nJson = await notifRes.json().catch(() => null);
        const nRows = Array.isArray(nJson?.data) ? nJson.data : [];
        setNotificationCount(nRows.filter((n) => n.unread).length);
      }

      let userData = null;
      if (userRes && userRes.status === 401) {
        await logoutSession();
        router.replace("/login");
        return;
      }
      if (userRes && userRes.ok) {
        const result = await userRes.json().catch(() => null);
        userData = result?.data || result?.user || result || null;
      }

      let sellerObj = null;
      if (sellerRes && sellerRes.ok) {
        const sResult = await sellerRes.json().catch(() => null);
        sellerObj =
          sResult?.data?.seller ||
          sResult?.data?.profile ||
          sResult?.data ||
          sResult?.seller ||
          sResult?.profile ||
          null;
      }

      if (userData || sellerObj) {
        const resolvedSellerStatus =
          sellerObj?.status ||
          sellerObj?.verificationStatus ||
          sellerObj?.approvalStatus ||
          userData?.sellerStatus ||
          userData?.sellerData?.status ||
          null;

        const updated = updateSessionUser((existingSession) => ({
          ...existingSession,
          ...(userData || {}),
          sellerPaid: Boolean(
            existingSession?.sellerPaid ||
            userData?.sellerPaid ||
            sellerObj?.paymentConfirmed ||
            sellerObj?.sellerPaid
          ),
          sellerApproved: Boolean(
            existingSession?.sellerApproved ||
            userData?.sellerApproved ||
            sellerObj?.sellerApproved
          ),
          sellerOnboarded: Boolean(
            existingSession?.sellerOnboarded ||
            userData?.sellerOnboarded ||
            sellerObj
          ),
          ...(resolvedSellerStatus ? { sellerStatus: resolvedSellerStatus } : {}),
          ...(sellerObj && typeof sellerObj === "object"
            ? {
                sellerData: {
                  ...(userData?.sellerData || {}),
                  ...sellerObj,
                },
              }
            : {}),
        }));
        setLiveUser(updated);

        // Enforce live Seller portal access guard: block Buyers/unpaid users from typing /seller/dashboard etc.
        const sellerCheck = getSellerVerificationState(updated);
        if (!isSellerHome && !sellerCheck.isActiveSeller) {
          if (updated?.buyerPaid) {
            await setActivePortal("buyer");
            router.replace("/buyer");
          } else {
            await setActivePortal("seller", { preview: true });
            router.replace("/seller/home");
          }
          return;
        }
        setPortalVerified(true);
        return;
      }
      setPortalVerified(true);
    } catch {
      setPortalVerified(true);
    }
  }, [router, isSellerHome]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (active) {
        await fetchVerification();
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [fetchVerification, router]);

  const verification = getSellerVerificationState(liveUser || sessionUser);

  useEffect(() => {
    if (isSellerHome && verification.isActiveSeller) {
      router.replace("/seller/dashboard");
    }
  }, [isSellerHome, verification.isActiveSeller, router]);

  if (isSellerHome && !verification.isActiveSeller) {
    return (
      <div className="seller-portal-root min-h-screen text-[#152B1E] flex flex-col overflow-x-clip bg-[#fbfaef]">
        <SellerPreOnboardNav verification={verification} />
        <main className="flex-1 w-full min-w-0">{children}</main>
      </div>
    );
  }

  if (!isSellerHome && !portalVerified) {
    return (
      <div className="fixed inset-0 z-[9999] bg-[#F4FCEB] flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-sm w-full text-center shadow-sm border border-[#D5E8C8]">
          <div className="w-10 h-10 border-4 border-[#174B35] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-bold text-[#0B3C26]">Checking seller access...</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="seller-portal-root min-h-screen text-[#152B1E] flex flex-col overflow-x-clip"
      style={{
        fontFamily: "var(--font-plus-jakarta), var(--font-inter), sans-serif",
        backgroundColor: "#ECF8E2",
        backgroundImage:
          "radial-gradient(ellipse 60% 40% at 10% 8%, rgba(163, 230, 53, 0.22) 0%, transparent 70%), radial-gradient(ellipse 52% 38% at 92% 18%, rgba(101, 163, 13, 0.14) 0%, transparent 70%), linear-gradient(180deg, #F4FCEB 0%, #E6F6D5 50%, #F1FAE8 100%)",
        backgroundAttachment: "fixed",
      }}
    >
      <SellerTopNav
        sellerName={profile.businessName || "Seller"}
        sellerType={profile.sellerType || "Farmer"}
        avatarInitials={profile.avatarInitials || "S"}
        enquiryCount={enquiryCount}
        notificationCount={notificationCount}
      />

      <main
        className={
          isSellerHome
            ? "flex-1 w-full min-w-0 p-0"
            : "flex-1 px-3 xs:px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-20 md:pb-10 max-w-[1600px] w-full mx-auto min-w-0"
        }
      >
        {children}
      </main>
    </div>
  );
}

export default function SellerLayout({ children }) {
  return (
    <SellerProvider>
      <SellerLayoutShell>{children}</SellerLayoutShell>
    </SellerProvider>
  );
}
