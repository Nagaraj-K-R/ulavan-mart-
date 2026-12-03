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
    norm === "verified";

  const hasCompletedPayment = Boolean(user?.sellerPaid);
  const hasDraftOrPending = Boolean(
    user?.hasSellerDraft || user?.sellerOnboarded || norm === "payment_pending"
  );

  // Only treat Seller as submitted/onboarded once payment is completed (or Admin already approved)
  const isOnboarded = hasCompletedPayment || isExplicitlyApproved;
  if (!isOnboarded) {
    return {
      isOnboarded: false,
      isApproved: false,
      isPending: false,
      isRejected: false,
      isPaymentPending: hasDraftOrPending,
      rawStatus: hasDraftOrPending ? (rawStatus || "PAYMENT_PENDING") : "",
    };
  }

  if (isExplicitlyApproved) {
    return {
      isOnboarded: true,
      isApproved: true,
      isPending: false,
      isRejected: false,
      isPaymentPending: false,
      rawStatus: rawStatus || "Approved",
    };
  }

  if (norm === "rejected" || norm === "suspended" || norm === "declined") {
    return {
      isOnboarded: true,
      isApproved: false,
      isPending: false,
      isRejected: true,
      isPaymentPending: false,
      rawStatus,
    };
  }

  return {
    isOnboarded: true,
    isApproved: false,
    isPending: true,
    isRejected: false,
    isPaymentPending: false,
    rawStatus: rawStatus || "Pending Review",
  };
}


