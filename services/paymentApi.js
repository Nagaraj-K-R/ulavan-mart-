/**
 * Ulavan Santhai - Payment API Service
 * Strictly communicates with backend API (/api/v1/payments).
 * Implements real 2-step Razorpay Order Creation and Cryptographic Verification.
 * No mock data, no static dummy fallback arrays.
 */

import { apiFetch } from "./apiConfig";

/**
 * Configurable Role-Based Pricing Plans (metadata for UI display)
 * Note: Actual transaction amounts are strictly governed by backend database.
 */
export const PRICING_PLANS = {
  BUYER: {
    id: "BUYER_ANNUAL",
    legacyId: "plan_buyer_base",
    role: "BUYER",
    name: "Buyer Verified Plan",
    basePrice: 365,
    taxAmount: 0,
    totalAmount: 365,
    currency: "INR",
    billingCycle: "Annual Access (₹1.00/day)",
    description: "Full 1-year verified access to connect directly with agricultural cultivators, farmers, and FPOs.",
    benefits: [
      "100% Verified Buyer & Procurement Badge",
      "Direct access to farmer harvest & produce listings",
      "Direct phone and WhatsApp contact with verified farmers",
      "Create bulk procurement requests & RFQs",
      "Zero middleman brokerage & zero trade commission",
    ],
  },
  SELLER: {
    id: "SELLER_ANNUAL",
    legacyId: "plan_seller_monthly",
    role: "SELLER",
    name: "Seller Platform Membership",
    basePrice: 365,
    taxAmount: 0,
    totalAmount: 365,
    currency: "INR",
    billingCycle: "Annual Access (₹1.00/day)",
    renewalPeriodDays: 365,
    description: "Showcase agricultural harvest lots, receive verified commercial buyer enquiries, and access fair-trade market tools.",
    benefits: [
      "List and showcase unlimited agricultural crop lots",
      "Prominent verified producer listing badge",
      "Receive direct buyer enquiries and request for quotes",
      "Zero commission on all farm-gate transactions",
      "Direct farmer-to-buyer transparent communication",
    ],
  },
};

/**
 * Step 1: Create payment order on backend
 * Calls POST /api/v1/payments/create-order with { categories: selectedCategories }
 * Backend fetches price from database, creates Razorpay order, returns { orderId, amount, currency, keyId, plan }
 */
export async function createRazorpayOrder(input = []) {
  const isPlanPayload =
    input && typeof input === "object" && !Array.isArray(input) && input.planId;

  if (isPlanPayload) {
    return apiFetch("/api/v1/payments/create-order", {
      method: "POST",
      body: JSON.stringify({
        planId: input.planId,
        ...(Array.isArray(input.categories) ? { categories: input.categories } : {}),
      }),
    });
  }

  const categoriesList = Array.isArray(input)
    ? input
    : input?.categories || (typeof input === "string" ? [input] : []);

  return apiFetch("/api/v1/payments/create-order", {
    method: "POST",
    body: JSON.stringify({
      categories: categoriesList,
    }),
  });
}

/**
 * Step 2: Verify payment signatures on backend
 * Calls POST /api/v1/payments/verify with { razorpay_order_id, razorpay_payment_id, razorpay_signature, paymentMethod }
 * Backend performs HMAC-SHA256 verification and activates user account in database.
 */
export async function verifyRazorpayPayment(verificationData) {
  return apiFetch("/api/v1/payments/verify", {
    method: "POST",
    body: JSON.stringify(verificationData),
  });
}

export async function recordRazorpayFailure({ orderId, paymentId, reason } = {}) {
  return apiFetch("/api/v1/payments/fail", {
    method: "POST",
    body: JSON.stringify({ orderId, paymentId, reason }),
  });
}

export async function reconcileRazorpayPayments() {
  return apiFetch("/api/v1/payments/reconcile", {
    method: "POST",
  });
}

/**
 * Backward-compatible helper for legacy components
 * Note: Razorpay order creation and verification are handled during checkout.
 */
export async function submitRolePayment() {
  return { success: true };
}

/**
 * Fetch live authenticated user profile from backend (/api/user/me)
 * Used to immediately synchronize Supabase database states (buyerPaid, buyerOnboarded, etc.)
 */
export async function fetchCurrentUserProfile() {
  const res = await apiFetch("/api/user/me", { method: "GET" });
  if (res.success && res.data) {
    const userObj = res.data?.user || res.data?.data || res.data;
    return {
      success: true,
      user: userObj,
    };
  }
  return {
    success: false,
    user: null,
    error: res.error || "Unable to fetch live user profile.",
  };
}
export async function getPaymentHistory() {
  const res = await apiFetch("/api/v1/payments/history", { method: "GET" });
  if (res.success && Array.isArray(res.data)) {
    return {
      success: true,
      data: res.data,
    };
  }
  return {
    success: false,
    data: [],
    error: res.error || "Failed to fetch payment history.",
  };
}

export const fetchPaymentHistory = getPaymentHistory;

/**
 * Classify a payment record as belonging to "BUYER" or "SELLER" so Buyer and
 * Seller billing views never mix payments for users who hold both roles.
 */
export function resolvePaymentPortalRole(payment) {
  if (!payment || typeof payment !== "object") return "";
  const explicitRole = String(payment.role || payment.userRole || "")
    .trim()
    .toUpperCase();
  if (explicitRole === "BUYER" || explicitRole === "SELLER") {
    return explicitRole;
  }

  const text = `${payment.planId || ""} ${payment.plan || ""} ${
    payment.description || ""
  } ${payment.paymentType || ""}`.toLowerCase();

  if (
    text.includes("buyer") ||
    text.includes("topup") ||
    text.includes("access pack") ||
    text.includes("seller access") ||
    text.includes("slot") ||
    text.includes("moq")
  ) {
    return "BUYER";
  }

  if (
    text.includes("seller") ||
    text.includes("category") ||
    text.includes("unlock") ||
    (Array.isArray(payment.categories) && payment.categories.length > 0) ||
    Boolean(payment.categoryId)
  ) {
    return "SELLER";
  }

  return "";
}

export function filterPaymentsByRole(payments, targetRole) {
  const list = Array.isArray(payments) ? payments : [];
  const want = String(targetRole || "").trim().toUpperCase();
  if (want !== "BUYER" && want !== "SELLER") return list;
  return list.filter((p) => resolvePaymentPortalRole(p) === want);
}

export async function fetchLiveMembershipPlans() {
  const res = await apiFetch("/api/v1/payments/plans", { method: "GET" });
  const list = Array.isArray(res?.raw?.plans)
    ? res.raw.plans
    : Array.isArray(res?.data?.plans)
    ? res.data.plans
    : Array.isArray(res?.data)
    ? res.data
    : [];

  const byId = {};
  for (const p of list) {
    if (!p?.id) continue;
    const rupees = Math.round(Number(p.priceInPaise || 0) / 100) || Number(p.amountRupees || 0) || 0;
    byId[String(p.id).toUpperCase()] = {
      ...p,
      priceRupees: rupees,
    };
  }
  return {
    success: Boolean(res?.success),
    list,
    byId,
    sellerAnnual: byId.SELLER_ANNUAL?.priceRupees || 365,
    buyerAnnual: byId.BUYER_ANNUAL?.priceRupees || 365,
    buyerTopup10: byId.BUYER_TOPUP_10?.priceRupees || 10,
    buyerAnnualSlots: Math.max(1, Number(byId.BUYER_ANNUAL?.sellerSlots) || 10),
    buyerTopupSlots: Math.max(1, Number(byId.BUYER_TOPUP_10?.sellerSlots) || 10),
  };
}
