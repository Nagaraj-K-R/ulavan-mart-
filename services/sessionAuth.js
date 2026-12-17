"use client";

import { useSyncExternalStore } from "react";

const subscribeSession = (callback) => {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener("ulavan_session_updated", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("ulavan_session_updated", callback);
  };
};

export function syncAuthCookies(userData) {
  if (typeof document === "undefined") return;
  try {
    const roleVal = String(
      userData?.activeRole || userData?.role || "unassigned"
    )
      .trim()
      .toLowerCase();
    document.cookie = "ulavan_session=1; path=/; SameSite=Lax";
    document.cookie = `ulavan_role=${encodeURIComponent(roleVal)}; path=/; SameSite=Lax`;
  } catch {
    // ignore cookie errors
  }
}

export function clearAuthCookies() {
  if (typeof document === "undefined") return;
  try {
    document.cookie = "ulavan_session=; path=/; Max-Age=0; SameSite=Lax";
    document.cookie = "ulavan_role=; path=/; Max-Age=0; SameSite=Lax";
  } catch {
    // ignore cookie errors
  }
}

export const defaultSessionUser = {
  name: "",
  username: "",
  email: "",
  mobile: "",
  role: "unassigned",
  activeRole: "unassigned",
  isPaid: false,
  onboarded: false,
  status: "active",
};

let cachedClientString = null;
let lastRawStorage = null;

function getClientSnapshot() {
  if (typeof window === "undefined") {
    return JSON.stringify(defaultSessionUser);
  }

  try {
    // Strictly read authoritative backend user object from ulavan_user
    const raw = sessionStorage.getItem("ulavan_user") || "";

    if (raw === lastRawStorage && cachedClientString !== null) {
      return cachedClientString;
    }

    lastRawStorage = raw;

    if (raw) {
      const parsed = JSON.parse(raw);
      cachedClientString = JSON.stringify({
        id: parsed.id || parsed.userId || parsed._id || "",
        name: parsed.name || parsed.username || defaultSessionUser.name,
        username: parsed.username || defaultSessionUser.username,
        email: parsed.email || defaultSessionUser.email,
        mobile: parsed.mobile || defaultSessionUser.mobile,
        role: parsed.role || "unassigned",
        activeRole: parsed.activeRole || (parsed.role ? parsed.role.toLowerCase() : "unassigned"),
        isPaid: Boolean(parsed.isPaid || parsed.sellerPaid || parsed.buyerPaid),
        onboarded: Boolean(parsed.sellerOnboarded || parsed.buyerOnboarded || parsed.onboarded),
        buyerPaid: Boolean(parsed.buyerPaid),
        buyerOnboarded: Boolean(parsed.buyerOnboarded),
        sellerPaid: Boolean(parsed.sellerPaid),
        sellerOnboarded: Boolean(parsed.sellerOnboarded),
        hasSellerDraft: Boolean(parsed.hasSellerDraft),
        hasBuyerDraft: Boolean(parsed.hasBuyerDraft),
        sellerStatus:
          parsed.sellerStatus ||
          parsed.sellerData?.status ||
          parsed.sellerData?.verificationStatus ||
          parsed.sellerData?.approvalStatus ||
          null,
        sellerApproved:
          typeof parsed.sellerApproved === "boolean"
            ? parsed.sellerApproved
            : typeof parsed.isSellerApproved === "boolean"
              ? parsed.isSellerApproved
              : null,
        status: parsed.status || "active",
        subType: parsed.subType || null,
        sellerData: parsed.sellerData || null,
        buyerData: parsed.buyerData || null,
        payment: parsed.payment || null,
        buyerPayment: parsed.buyerPayment || null,
        sellerPayment: parsed.sellerPayment || null,
      });
      return cachedClientString;
    }
  } catch {
    // ignore
  }

  cachedClientString = JSON.stringify(defaultSessionUser);
  return cachedClientString;
}

const serverSnapshotString = JSON.stringify(defaultSessionUser);

function getServerSnapshot() {
  return serverSnapshotString;
}

/**
 * useSessionUser hook
 * Provides hydration-safe access to logged-in user credentials from session / local storage.
 */
export function useSessionUser() {
  const authJson = useSyncExternalStore(
    subscribeSession,
    getClientSnapshot,
    getServerSnapshot
  );

  try {
    return JSON.parse(authJson);
  } catch {
    return defaultSessionUser;
  }
}

/**
 * Resolves whether a seller has completed onboarding/payment and whether Admin has approved their profile.
 * Returns { isOnboarded, isApproved, isPending, isRejected, rawStatus }.
 */
export function getSellerVerificationState(user) {
  const rawStatus =
    user?.sellerStatus ||
    user?.sellerData?.status ||
    user?.sellerData?.verificationStatus ||
    user?.sellerData?.approvalStatus ||
    user?.verificationStatus ||
    user?.approvalStatus ||
    "";

  const norm = String(rawStatus).trim().toLowerCase();
  const isExplicitlyApproved =
    user?.sellerApproved === true ||
    user?.isSellerApproved === true ||
    norm === "approved" ||
    norm === "verified" ||
    norm === "active" ||
    norm === "published";

  const hasCompletedPayment = Boolean(user?.sellerPaid);
  const isRejected =
    norm === "rejected" || norm === "suspended" || norm === "declined";

  const hasSubmittedApplication = Boolean(
    user?.sellerOnboarded ||
      hasCompletedPayment ||
      isExplicitlyApproved ||
      isRejected ||
      norm === "pending review" ||
      norm === "pending_review"
  );

  // Seller has not yet submitted onboarding Steps 1-3 for verification
  if (!hasSubmittedApplication) {
    const hasDraft = Boolean(user?.hasSellerDraft || norm === "payment_pending");
    return {
      isOnboarded: false,
      isApproved: false,
      isPending: false,
      isRejected: false,
      isPaymentPending: hasDraft,
      isPaymentRequested: false,
      isActiveSeller: false,
      rawStatus: hasDraft ? (rawStatus || "PAYMENT_PENDING") : "",
    };
  }

  if (isRejected) {
    return {
      isOnboarded: true,
      isApproved: false,
      isPending: false,
      isRejected: true,
      isPaymentPending: false,
      isPaymentRequested: false,
      isActiveSeller: false,
      rawStatus,
    };
  }

  if (isExplicitlyApproved || hasCompletedPayment) {
    return {
      isOnboarded: true,
      isApproved: true,
      isPending: false,
      isRejected: false,
      isPaymentPending: !hasCompletedPayment,
      isPaymentRequested: !hasCompletedPayment,
      isActiveSeller: hasCompletedPayment,
      rawStatus: rawStatus || "Approved",
    };
  }

  // Submitted and waiting for Admin verification BEFORE payment
  return {
    isOnboarded: true,
    isApproved: false,
    isPending: true,
    isRejected: false,
    isPaymentPending: false,
    isPaymentRequested: false,
    isActiveSeller: false,
    rawStatus: rawStatus || "Pending Review",
  };
}


