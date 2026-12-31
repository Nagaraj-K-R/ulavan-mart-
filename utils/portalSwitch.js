import {
  getSessionUserSnapshot,
  hydrateSessionUser,
  setActivePortal,
  syncAuthCookies,
} from "@/services/sessionAuth";
import { fetchCurrentUserProfile } from "@/services/paymentApi";

export function isBuyerRegistered(user) {
  return Boolean(user?.buyerPaid || user?.buyerOnboarded || user?.buyerApproved);
}

export function isSellerRegistered(user) {
  return Boolean(user?.sellerPaid || user?.sellerOnboarded || user?.sellerApproved);
}

export async function fetchBuyerRegistrationFlag() {
  try {
    await hydrateSessionUser({ force: true });
    const res = await fetchCurrentUserProfile();
    if (res?.success && res.user) {
      return isBuyerRegistered(res.user);
    }
  } catch {
    // fallback to in-memory session state
  }
  return isBuyerRegistered(getSessionUserSnapshot());
}

export async function navigateToBuyerPortal(router) {
  let isBuyerReady = false;
  try {
    const res = await fetchCurrentUserProfile();
    if (res?.success && res.user) {
      isBuyerReady = Boolean(res.user.buyerPaid);
    }
  } catch {
    // fallback to in-memory session state
  }
  if (!isBuyerReady) {
    isBuyerReady = Boolean(getSessionUserSnapshot()?.buyerPaid);
  }
  if (isBuyerReady) {
    syncAuthCookies({ role: "buyer" });
    await setActivePortal("buyer");
  } else {
    syncAuthCookies({ role: "buyer_explore" });
    await setActivePortal("buyer", { preview: true });
  }
  const target = isBuyerReady ? "/buyer" : "/buyer/explore";
  if (typeof window !== "undefined") {
    window.location.assign(target);
  } else {
    router.push(target);
  }
}
