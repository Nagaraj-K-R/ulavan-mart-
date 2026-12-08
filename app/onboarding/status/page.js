"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import StatusBadge from "@/components/onboarding/StatusBadge";
import { getApplicationStatus } from "@/services/onboardingApi";
import BrandLogo from "@/components/ui/BrandLogo";

function ApplicationStatusContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const appIdFromQuery = searchParams.get("id");
  const [appId] = useState(() => {
    if (appIdFromQuery) return appIdFromQuery;
    if (typeof window !== "undefined") {
      return sessionStorage.getItem("ulavan_latest_app_id") || "APP_US_SAMPLE001";
    }
    return "APP_US_SAMPLE001";
  });

  const [statusData, setStatusData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const isBuyerApp = appId?.toUpperCase().includes("BUYER");

  const role =
    statusData?.payload?.role ||
    (statusData?.buyerStatus && statusData?.sellerStatus
      ? "BOTH"
      : statusData?.sellerStatus
      ? "SELLER"
      : statusData
      ? "BUYER"
      : "SELLER");

  useEffect(() => {
    if (isBuyerApp || (!isLoading && statusData && role === "BUYER")) {
      router.replace("/");
    }
  }, [isBuyerApp, isLoading, statusData, role, router]);

  useEffect(() => {
    let isSubscribed = true;

    async function loadStatus() {
      if (!appId || isBuyerApp) {
        setIsLoading(false);
        return;
      }
      try {
        const res = await getApplicationStatus(appId);
        const payloadData = res?.data || res?.application || null;
        if (isSubscribed) {
          if (res?.success && payloadData) {
            const loadedRole =
              payloadData?.payload?.role ||
              payloadData?.role ||
              (payloadData?.sellerStatus ? "SELLER" : "BUYER");
            if (String(loadedRole).toUpperCase() === "BUYER") {
              router.replace("/buyer");
              return;
            }
            setStatusData(payloadData);
          } else {
            setErrorMessage("Unable to locate application details.");
          }
        }
      } catch (err) {
        if (isSubscribed) {
          setErrorMessage(err.message || "Failed to load application status.");
        }
      } finally {
        if (isSubscribed) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    }

    loadStatus();

    return () => {
      isSubscribed = false;
    };
  }, [appId, isBuyerApp, router]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const res = await getApplicationStatus(appId);
      const payloadData = res?.data || res?.application || null;
      if (res?.success && payloadData) {
        setStatusData(payloadData);
      }
    } catch {
      // ignore
    } finally {
      setIsRefreshing(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "Just now";
    try {
      return new Date(dateStr).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      });
    } catch {
      return dateStr;
    }
  };

  if (isBuyerApp) {
    return null;
  }

  if (isLoading) {
    return (
      <div className="w-full max-w-2xl bg-white rounded-2xl border border-[#E2DED2] shadow-sm p-10 text-center">
        <div className="w-10 h-10 border-3 border-[#174B35] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm font-semibold text-[#174B35]">Loading your application status...</p>
      </div>
    );
  }

  if (statusData && role === "BUYER") {
    return null;
  }
  const isBoth = role === "BOTH";

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      sessionStorage.clear();
      localStorage.removeItem("ulavan_auth_token");
      localStorage.removeItem("ulavan_registered_user");
    }
    router.push("/login");
  };

  const normalizedSellerStatus = String(statusData?.sellerStatus || "").trim().toUpperCase();
  const normalizedOverallStatus = String(statusData?.overallStatus || "").trim().toUpperCase();
  const isPaid = Boolean(statusData?.sellerPaid);
  const isApproved = Boolean(
    statusData?.sellerApproved || ["APPROVED", "VERIFIED"].includes(normalizedSellerStatus)
  );
  const isRejected =
    ["REJECTED", "SUSPENDED"].includes(normalizedOverallStatus) ||
    ["REJECTED", "SUSPENDED"].includes(normalizedSellerStatus);
  const amount = statusData?.payableAmount || 365;

  const classificationLabel =
    statusData?.payload?.buyerType && statusData?.payload?.sellerType
      ? `${statusData.payload.buyerType} & ${statusData.payload.sellerType}`
      : statusData?.payload?.sellerType || statusData?.payload?.buyerType || "Producer";

  return (
    <div className="w-full max-w-2xl bg-white rounded-2xl border border-[#E2DED2] border-t-4 border-t-[#174B35] shadow-sm overflow-hidden my-6">
      {/* Top Bar */}
      <div className="px-6 py-4 bg-[#FAF8F3] border-b border-[#EAE6DA] flex items-center justify-between gap-3">
        <BrandLogo width={140} priority />
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="px-3 py-1.5 text-xs font-semibold rounded-lg text-[#174B35] hover:bg-[#EAE6DA]/70 transition-colors flex items-center gap-1.5"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            <span>Home</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg text-gray-600 hover:text-gray-900 hover:bg-[#EAE6DA]/70 transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span>Logout</span>
          </button>
        </div>
      </div>

      <div className="p-6 sm:p-8 space-y-6">
        {/* Title & Status */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => router.back()}
              className="p-2 rounded-lg border border-[#E2DED2] text-gray-600 hover:text-[#174B35] hover:bg-[#FAF8F3] transition-colors cursor-pointer mt-0.5"
              title="Go back"
              aria-label="Go back"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#1A2E22] tracking-tight">
                Producer Verification Status
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">
                Application ID: <span className="font-mono font-semibold text-gray-700">{statusData?.applicationId || appId}</span>
              </p>
            </div>
          </div>

          <StatusBadge status={statusData?.overallStatus || "PENDING_REVIEW"} size="md" />
        </div>

        {/* Clean Key-Value Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 px-4 rounded-xl bg-[#FAF8F3] border border-[#EAE6DA] text-xs">
          <div>
            <span className="text-gray-500 block">Submitted</span>
            <span className="font-semibold text-gray-900 mt-0.5 block">{formatDate(statusData?.submissionDate)}</span>
          </div>
          <div>
            <span className="text-gray-500 block">Role</span>
            <span className="font-semibold text-[#174B35] mt-0.5 block">{role}</span>
          </div>
          <div>
            <span className="text-gray-500 block">Category</span>
            <span className="font-semibold text-gray-900 mt-0.5 block truncate" title={classificationLabel}>
              {classificationLabel}
            </span>
          </div>
          <div>
            <span className="text-gray-500 block">Membership Fee</span>
            <span
              className={`font-semibold mt-0.5 block ${
                isPaid ? "text-[#174B35]" : isApproved ? "text-amber-700" : "text-gray-800"
              }`}
            >
              {isPaid ? `₹${amount} Paid` : isApproved ? `₹${amount} Due` : "After Approval"}
            </span>
          </div>
        </div>

        {/* Single Clear Status Notice */}
        {isPaid ? (
          <div className="p-4 rounded-xl bg-[#EEF6F0] border border-[#CBE2D0] border-l-4 border-l-[#174B35] flex items-center justify-between flex-wrap gap-3">
            <div className="space-y-0.5">
              <h2 className="text-sm font-bold text-[#174B35]">
                Your Seller Account is Active
              </h2>
              <p className="text-xs text-gray-700">
                Your farm profile and payment are verified. You can now list your harvest and connect with buyers.
              </p>
            </div>
            <Link
              href="/seller/dashboard"
              className="px-4 py-2 rounded-lg bg-[#174B35] hover:bg-[#113827] text-white font-semibold text-xs transition-colors"
            >
              Open Seller Dashboard &rarr;
            </Link>
          </div>
        ) : isApproved ? (
          <div className="p-4 rounded-xl bg-[#EEF6F0] border border-[#CBE2D0] border-l-4 border-l-[#174B35] flex items-center justify-between flex-wrap gap-3">
            <div className="space-y-0.5 max-w-md">
              <h2 className="text-sm font-bold text-[#174B35]">
                Profile Approved — Complete Membership Payment (₹{amount})
              </h2>
              <p className="text-xs text-gray-700">
                Our team has verified your farm details and documents. Pay the annual fee to start listing your produce.
              </p>
            </div>
            <Link
              href="/onboarding?role=seller&step=5"
              className="px-4 py-2 rounded-lg bg-[#174B35] hover:bg-[#113827] text-white font-semibold text-xs transition-colors"
            >
              Pay ₹{amount} Now &rarr;
            </Link>
          </div>
        ) : isRejected ? (
          <div className="p-4 rounded-xl bg-red-50/80 border border-red-200 border-l-4 border-l-red-600 flex items-center justify-between flex-wrap gap-3">
            <div className="space-y-0.5 max-w-md">
              <h2 className="text-sm font-bold text-red-900">
                Changes Needed Before Approval
              </h2>
              <p className="text-xs text-red-800">
                Your application was not approved yet. Update your details and resubmit—no fee was charged.
              </p>
            </div>
            <Link
              href="/onboarding?role=seller&step=1&mode=edit"
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold text-xs transition-colors"
            >
              Edit &amp; Resubmit &rarr;
            </Link>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-[#FDF9EE] border border-[#EEDCA8] border-l-4 border-l-[#C98A1A]">
            <h2 className="text-sm font-bold text-[#6E4A06]">
              Waiting for Verification
            </h2>
            <p className="text-xs text-[#7A5B1D] mt-1 leading-relaxed">
              We are reviewing your farm details and documents. No payment is needed right now—once approved, you can complete the ₹{amount} membership fee here.
            </p>
          </div>
        )}

        {/* Simple Horizontal Progress Steps */}
        <div>
          <h3 className="text-xs font-semibold text-gray-500 mb-3">Verification Progress</h3>
          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              { label: "Submitted", sub: "Details saved", done: true, current: false },
              {
                label: "Farm Check",
                sub: isApproved ? "Approved" : "In review",
                done: isApproved,
                current: !isApproved && !isRejected,
              },
              {
                label: "Membership",
                sub: isPaid ? "Paid" : isApproved ? "Ready" : "After check",
                done: isPaid,
                current: isApproved && !isPaid,
              },
              {
                label: "Live Market",
                sub: isPaid && isApproved ? "Active" : "Locked",
                done: isPaid && isApproved,
                current: false,
              },
            ].map((step, idx) => (
              <div key={step.label} className="flex flex-col items-center">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold mb-1.5 ${
                    step.done
                      ? "bg-[#174B35] text-white"
                      : step.current
                        ? "bg-[#C98A1A] text-white"
                        : "bg-[#EAE6DA] text-gray-500"
                  }`}
                >
                  {step.done ? (
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    idx + 1
                  )}
                </div>
                <span className="text-xs font-semibold text-gray-900">{step.label}</span>
                <span className="text-[11px] text-gray-500">{step.sub}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Clean Verification Checklist */}
        <div className="border border-[#EAE6DA] rounded-xl divide-y divide-[#EAE6DA]">
          {(role === "BUYER" || isBoth) && (
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-gray-900">Buyer Profile</p>
                <p className="text-[11px] text-gray-500">Delivery &amp; procurement details</p>
              </div>
              <StatusBadge status={statusData?.buyerStatus || "PENDING_REVIEW"} size="sm" />
            </div>
          )}

          {(role === "SELLER" || isBoth) && (
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-gray-900">Farm &amp; Seller Profile</p>
                <p className="text-[11px] text-gray-500">Crop classification &amp; farm address</p>
              </div>
              <StatusBadge status={statusData?.sellerStatus || "PENDING_REVIEW"} size="sm" />
            </div>
          )}

          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-gray-900">Identity &amp; Land Documents</p>
              <p className="text-[11px] text-gray-500">Uploaded certificates &amp; ID proof</p>
            </div>
            <StatusBadge status={statusData?.documentStatus || "PENDING_REVIEW"} size="sm" />
          </div>

          {statusData?.adminComments && (
            <div className="px-4 py-3 bg-[#FAF8F3]">
              <p className="text-[11px] font-semibold text-gray-500 mb-0.5">Reviewer Note</p>
              <p className="text-xs text-gray-700 leading-relaxed">{statusData.adminComments}</p>
            </div>
          )}
        </div>

        {/* Requested Corrections (only if present) */}
        {statusData?.requestedCorrections && (
          <div className="p-4 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="text-xs font-bold text-orange-900">Requested Corrections</p>
              <p className="text-xs text-orange-800 mt-0.5">{statusData.requestedCorrections}</p>
            </div>
            <Link
              href="/onboarding"
              className="px-3 py-1.5 text-xs font-semibold bg-orange-600 hover:bg-orange-700 text-white rounded-lg transition-colors"
            >
              Edit Details &rarr;
            </Link>
          </div>
        )}

        {/* Footer Actions */}
        <div className="pt-2 border-t border-[#EAE6DA] flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="px-3.5 py-2 rounded-lg border border-[#E2DED2] hover:bg-[#FAF8F3] text-gray-700 font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>{isRefreshing ? "Checking..." : "Refresh Status"}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-lg border border-[#E2DED2] hover:bg-[#FAF8F3] text-gray-700 font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              <span>Print</span>
            </button>
          </div>

          <Link
            href="/get-started"
            className="px-4 py-2 rounded-lg border border-[#174B35] text-[#174B35] hover:bg-[#EEF6F0] font-semibold text-xs transition-colors"
          >
            Switch Role
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ApplicationStatusPage() {
  return (
    <div className="min-h-screen bg-[#F6F4EE] flex items-center justify-center p-4">
      <Suspense fallback={<div className="text-[#174B35] font-semibold p-8">Loading Status...</div>}>
        <ApplicationStatusContent />
      </Suspense>
    </div>
  );
}
