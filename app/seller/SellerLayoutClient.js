"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import SellerTopNav from "@/components/seller/layout/SellerTopNav";
import { SellerProvider } from "@/components/seller/layout/SellerContext";
import { useSessionUser, getSellerVerificationState } from "@/services/sessionAuth";
import { getDynamicSellerProfile } from "@/services/sellerApi";

function SellerLayoutShell({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const isSellerHome = pathname === "/seller/home" || pathname === "/seller";
  const sessionUser = useSessionUser();
  const profile = getDynamicSellerProfile(sessionUser);

  const [liveUser, setLiveUser] = useState(null);
  const [isCheckingVerification, setIsCheckingVerification] = useState(true);
  const [enquiryCount, setEnquiryCount] = useState(0);
  const [notificationCount, setNotificationCount] = useState(0);

  const fetchVerification = useCallback(async () => {
    try {
      const token =
        (typeof window !== "undefined" &&
          (sessionStorage.getItem("ulavan_auth_token") ||
            localStorage.getItem("ulavan_auth_token"))) ||
        "";

      if (!token) {
        router.replace("/login");
        return;
      }

      const headers = {
        Authorization: `Bearer ${token}`,
        "Cache-Control": "no-cache, no-store, must-revalidate",
      };

      const [userRes, sellerRes, enqRes, notifRes] = await Promise.all([
        fetch("/api/user/me", { headers, cache: "no-store" }).catch(() => null),
        fetch("/api/v1/seller/profile", { headers, cache: "no-store" }).catch(() => null),
        fetch("/api/v1/seller/enquiries", { headers, cache: "no-store" }).catch(() => null),
        fetch("/api/v1/seller/notifications", { headers, cache: "no-store" }).catch(() => null),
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
        if (typeof window !== "undefined") {
          sessionStorage.removeItem("ulavan_auth_token");
          sessionStorage.removeItem("ulavan_user");
          localStorage.removeItem("ulavan_auth_token");
          localStorage.removeItem("ulavan_user");
        }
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

        let existingSession = {};
        try {
          const raw = typeof window !== "undefined" ? sessionStorage.getItem("ulavan_user") : "";
          if (raw) existingSession = JSON.parse(raw);
        } catch {
          // ignore
        }

        const merged = {
          ...existingSession,
          ...(userData || {}),
          ...(resolvedSellerStatus ? { sellerStatus: resolvedSellerStatus } : {}),
          ...(sellerObj && typeof sellerObj === "object"
            ? {
                sellerData: {
                  ...(userData?.sellerData || {}),
                  ...sellerObj,
                },
              }
            : {}),
        };
        setLiveUser(merged);
        if (typeof window !== "undefined") {
          sessionStorage.setItem("ulavan_user", JSON.stringify(merged));
          window.dispatchEvent(new Event("ulavan_session_updated"));
        }
      }
    } catch {
      // ignore
    } finally {
      const hasTokenNow =
        typeof window !== "undefined" &&
        Boolean(sessionStorage.getItem("ulavan_auth_token") || localStorage.getItem("ulavan_auth_token"));
      if (hasTokenNow) setIsCheckingVerification(false);
    }
  }, [router]);

  const checkVerification = useCallback(async () => {
    setIsCheckingVerification(true);
    await fetchVerification();
  }, [fetchVerification]);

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

  if (isCheckingVerification && !verification.isActiveSeller) {
    return (
      <div className="min-h-screen bg-[#F5F5EB] flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center shadow-sm border border-[#DDE7CE]">
          <div className="w-10 h-10 border-4 border-[#174B35] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm font-bold text-[#0B3C26]">Verifying seller approval status...</p>
        </div>
      </div>
    );
  }

  if (!verification.isActiveSeller) {
    return (
      <div className="min-h-screen bg-[#F5F5EB] flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full text-center shadow-lg border border-[#DDE7CE] space-y-4">
          <div
            className={`w-14 h-14 rounded-full mx-auto flex items-center justify-center ${
              verification.isRejected
                ? "bg-red-100 text-red-600"
                : verification.isPaymentRequested
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-amber-100 text-amber-600"
            }`}
          >
            {verification.isRejected ? (
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : verification.isPaymentRequested ? (
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            ) : (
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            )}
          </div>

          <h2 className="text-xl font-black text-gray-900">
            {!verification.isOnboarded
              ? "Seller Onboarding Required"
              : verification.isRejected
                ? "Seller Verification Declined"
                : verification.isPaymentRequested
                  ? "Profile Verified! Complete Activation Payment"
                  : "Your Profile is Under Verification by Admin"}
          </h2>

          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            {!verification.isOnboarded
              ? "Please complete and submit your seller onboarding profile and documents first for Admin verification."
              : verification.isRejected
                ? "Your seller verification was declined or suspended by Admin. Please review your details and resubmit, or contact support."
                : verification.isPaymentRequested
                  ? "Admin has approved your seller application! Complete your ₹365/category activation payment now to unlock Seller Dashboard and start adding products."
                  : "Your seller onboarding details have been submitted. Once Admin approves your profile, you can complete payment to unlock your Seller Dashboard."}
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            {verification.isPaymentRequested ? (
              <button
                type="button"
                onClick={() => router.push("/onboarding?role=seller&step=5")}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-colors"
              >
                Proceed to Payment &rarr;
              </button>
            ) : verification.isOnboarded && !verification.isRejected ? (
              <button
                type="button"
                onClick={checkVerification}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-colors"
              >
                Refresh Status
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => router.push("/get-started")}
              className="flex-1 py-2.5 px-4 rounded-xl border border-[#174B35]/30 text-[#174B35] hover:bg-[#E8F0E3] text-xs sm:text-sm font-bold cursor-pointer transition-colors"
            >
              Back to Role Selection
            </button>
          </div>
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
