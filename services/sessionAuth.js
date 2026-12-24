"use client";

import { useEffect, useSyncExternalStore } from "react";

export const defaultSessionUser = {
  name: "",
  email: "",
  mobile: "",
  role: "unassigned",
  activeRole: "unassigned",
  isPaid: false,
  onboarded: false,
  phoneVerified: false,
  status: "active",
};

const listeners = new Set();
let memorySessionUser = null;
let lastSerialized = JSON.stringify(defaultSessionUser);
let inflightHydration = null;
let legacyPurged = false;

/**
 * Removes all Ulavan Santhai keys from browser localStorage and sessionStorage
 * so no database records, tokens, or personal details are exposed in DevTools storage.
 */
export function purgeSensitiveBrowserStorage() {
  if (typeof window === "undefined") return;
  const shouldRemoveKey = (key) =>
    key === "token" ||
    key.startsWith("ulavan_") ||
    key.startsWith("pibi_");

  try {
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const k = localStorage.key(i);
      if (k && shouldRemoveKey(k)) {
        localStorage.removeItem(k);
      }
    }
  } catch {
    // ignore storage errors
  }

  try {
    for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
      const k = sessionStorage.key(i);
      if (k && shouldRemoveKey(k)) {
        sessionStorage.removeItem(k);
      }
    }
  } catch {
    // ignore storage errors
  }
}

function normalizeSessionPayload(parsed) {
  if (!parsed || typeof parsed !== "object") {
    return { ...defaultSessionUser };
  }
  return {
    id: parsed.id || parsed.userId || parsed._id || "",
    name: parsed.name || defaultSessionUser.name,
    email: parsed.email || defaultSessionUser.email,
    mobile: parsed.mobile || defaultSessionUser.mobile,
    role: parsed.role || "unassigned",
    activeRole: parsed.activeRole || (parsed.role ? String(parsed.role).toLowerCase() : "unassigned"),
    isPaid: Boolean(parsed.isPaid || parsed.sellerPaid || parsed.buyerPaid),
    onboarded: Boolean(parsed.sellerOnboarded || parsed.buyerOnboarded || parsed.onboarded),
    phoneVerified: Boolean(parsed.phoneVerified || parsed.mobileVerified),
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
  };
}

function emitSessionUpdate() {
  lastSerialized = JSON.stringify(
    memorySessionUser ? normalizeSessionPayload(memorySessionUser) : defaultSessionUser
  );
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore listener errors
    }
  });
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("ulavan_session_updated"));
  }
}

export function getSessionUserSnapshot() {
  return memorySessionUser ? normalizeSessionPayload(memorySessionUser) : null;
}

export function setSessionUser(userData) {
  purgeSensitiveBrowserStorage();
  memorySessionUser = userData && typeof userData === "object" ? { ...userData } : null;
  emitSessionUpdate();
}

export function updateSessionUser(updater) {
  purgeSensitiveBrowserStorage();
  const base = memorySessionUser ? { ...memorySessionUser } : {};
  const next = typeof updater === "function" ? updater(base) : { ...base, ...(updater || {}) };
  memorySessionUser = next && typeof next === "object" ? next : null;
  emitSessionUpdate();
  return memorySessionUser;
}

export function clearSessionUser() {
  memorySessionUser = null;
  purgeSensitiveBrowserStorage();
  clearAuthCookies();
  emitSessionUpdate();
}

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

export async function hydrateSessionUser({ force = false } = {}) {
  if (typeof window === "undefined") return null;
  if (!legacyPurged) {
    purgeSensitiveBrowserStorage();
    legacyPurged = true;
  }

  if (!force && memorySessionUser) {
    return memorySessionUser;
  }

  if (!force && inflightHydration) {
    return inflightHydration;
  }

  inflightHydration = (async () => {
    try {
      const res = await fetch("/api/user/me", {
        credentials: "same-origin",
        cache: "no-store",
      }).catch(() => null);

      if (!res || res.status === 401) {
        if (res?.status === 401) {
          clearSessionUser();
        }
        return null;
      }

      if (res.ok) {
        const json = await res.json().catch(() => null);
        const u = json?.data || json?.user || json || null;
        if (u && typeof u === "object") {
          updateSessionUser((existing) => ({
            ...existing,
            ...u,
          }));
          return memorySessionUser;
        }
      }
    } catch {
      // ignore network error
    } finally {
      inflightHydration = null;
    }
    return memorySessionUser;
  })();

  return inflightHydration;
}

export async function logoutSession() {
  clearSessionUser();
  if (typeof window !== "undefined") {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
    }).catch(() => null);
  }
}

const subscribeSession = (callback) => {
  listeners.add(callback);
  if (typeof window !== "undefined") {
    window.addEventListener("ulavan_session_updated", callback);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("ulavan_session_updated", callback);
    }
  };
};

function getClientSnapshot() {
  if (typeof window === "undefined") {
    return serverSnapshotString;
  }
  if (!legacyPurged) {
    purgeSensitiveBrowserStorage();
    legacyPurged = true;
  }
  return lastSerialized;
}

const serverSnapshotString = JSON.stringify(defaultSessionUser);

function getServerSnapshot() {
  return serverSnapshotString;
}

/**
 * useSessionUser hook
 * Provides hydration-safe access to authenticated user state strictly in memory
 * (re-hydrated from /api/user/me via HttpOnly cookie on refresh, never from localStorage/sessionStorage).
 */
export function useSessionUser() {
  const authJson = useSyncExternalStore(
    subscribeSession,
    getClientSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    if (typeof document !== "undefined" && !memorySessionUser) {
      if (document.cookie.includes("ulavan_session=1")) {
        hydrateSessionUser().catch(() => null);
      }
    }
  }, []);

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
