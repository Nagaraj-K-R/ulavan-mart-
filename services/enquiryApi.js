/**
 * Ulavan Santhai - Buyer-Seller Enquiry API Service Layer
 * Strictly connects to backend API (/api/v1/enquiries).
 * No fake seed data or mock fallback data.
 */

import { apiFetch } from "./apiConfig";

/**
 * Submit a new enquiry to a seller strictly via backend API
 */
export async function createEnquiry(enquiryInput) {
  if (!enquiryInput.message || enquiryInput.message.trim().length < 5) {
    return {
      success: false,
      error: "Please enter a specific procurement enquiry message (minimum 5 characters).",
    };
  }

  const payload = {
    productId: enquiryInput.productId || null,
    productTitle: enquiryInput.productTitle || enquiryInput.commodity || "Produce Requirement",
    productCategory: enquiryInput.productCategory || "Agricultural Products",
    sellerId: enquiryInput.sellerId || "ALL_VERIFIED_SELLERS",
    sellerName: enquiryInput.sellerName || "Verified Producer",
    buyerName: enquiryInput.buyerName || "Buyer",
    buyerType: enquiryInput.buyerType || "Business Buyer",
    buyerPhone: enquiryInput.buyerPhone || "",
    buyerEmail: enquiryInput.buyerEmail || "",
    requestedQuantity: enquiryInput.quantity || enquiryInput.requestedQuantity || "100 kg",
    unit: enquiryInput.unit || "kg",
    message: enquiryInput.message.trim(),
    deliveryLocation: enquiryInput.deliveryLocation || "",
    targetPrice: enquiryInput.targetPrice || "",
  };

  return apiFetch("/api/v1/enquiries", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Get enquiries sent by the current Buyer strictly from backend API
 */
export async function getBuyerEnquiries(buyerId) {
  const endpoint = buyerId
    ? `/api/v1/buyer/enquiries?buyerId=${encodeURIComponent(buyerId)}`
    : "/api/v1/buyer/enquiries";

  const res = await apiFetch(endpoint, { method: "GET" });
  if (res.success && Array.isArray(res.data)) {
    return {
      success: true,
      data: res.data,
    };
  }

  // Fallback endpoint check if backend uses /api/v1/enquiries
  if (!res.success && res.status === 404) {
    const directRes = await apiFetch("/api/v1/enquiries", { method: "GET" });
    if (directRes.success && Array.isArray(directRes.data)) {
      return {
        success: true,
        data: directRes.data,
      };
    }
  }

  return {
    success: false,
    data: [],
    error: res.error || "Failed to fetch enquiries from backend.",
  };
}

/**
 * Get enquiries received by the Seller strictly from backend API
 */
export async function getSellerEnquiries(sellerId) {
  const endpoint = sellerId
    ? `/api/v1/seller/enquiries?sellerId=${encodeURIComponent(sellerId)}`
    : "/api/v1/seller/enquiries";

  const res = await apiFetch(endpoint, { method: "GET" });
  if (res.success && Array.isArray(res.data)) {
    return {
      success: true,
      data: res.data,
    };
  }

  return {
    success: false,
    data: [],
    error: res.error || "Failed to fetch seller enquiries from backend.",
  };
}

/**
 * Retrieve single enquiry by ID strictly from backend
 */
export async function getEnquiryById(enquiryId) {
  return apiFetch(`/api/v1/enquiries/${encodeURIComponent(enquiryId)}`, {
    method: "GET",
  });
}

/**
 * Seller responds to an existing enquiry strictly via backend API
 */
export async function respondToEnquiry(enquiryId, responseInput) {
  const text =
    typeof responseInput === "string"
      ? responseInput
      : responseInput?.responseMessage || responseInput?.message || "";
  if (!text || text.trim().length < 2) {
    return { success: false, error: "Please enter a response message." };
  }

  return apiFetch(`/api/v1/enquiries/${encodeURIComponent(enquiryId)}/messages`, {
    method: "POST",
    body: JSON.stringify({
      message: text.trim(),
      senderRole: "SELLER",
    }),
  });
}

/**
 * Buyer adds a follow-up reply message to an enquiry thread
 */
export async function replyToEnquiryAsBuyer(enquiryId, messageText) {
  return apiFetch(`/api/v1/enquiries/${encodeURIComponent(enquiryId)}/messages`, {
    method: "POST",
    body: JSON.stringify({ message: messageText, senderRole: "BUYER" }),
  });
}

/**
 * Update status of an enquiry (e.g. ANSWERED, CLOSED, ARCHIVED)
 */
export async function updateEnquiryStatus(enquiryId, status) {
  return apiFetch(`/api/v1/enquiries/${encodeURIComponent(enquiryId)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export const REVIEW_GRANT_MARKER = "review & photo upload access granted";
export const REVIEW_REVOKE_MARKER = "review access paused by seller";

/**
 * Determine if the seller has confirmed delivery / granted review access for this enquiry
 */
export function hasReviewAccessFromEnquiry(enquiry) {
  if (!enquiry) return false;
  if (
    enquiry.reviewAllowed === true ||
    enquiry.canReview === true ||
    enquiry.reviewAccessGranted === true ||
    enquiry.delivered === true
  ) {
    return true;
  }

  const st = String(enquiry.status || "").trim().toUpperCase();
  if (["DELIVERED", "COMPLETED", "REVIEW_ENABLED"].includes(st)) {
    return true;
  }

  const msgs = Array.isArray(enquiry.messages) ? enquiry.messages : [];
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i];
    if (String(m?.senderRole || "").toUpperCase() !== "SELLER") continue;
    const text = String(m?.message || "").toLowerCase();
    if (text.includes(REVIEW_GRANT_MARKER) || text.includes("review access granted")) {
      return true;
    }
    if (text.includes(REVIEW_REVOKE_MARKER) || text.includes("review access revoked")) {
      return false;
    }
  }

  return false;
}

/**
 * Seller marks product as delivered and grants/pauses buyer review & photo upload access
 */
export async function grantBuyerReviewAccess(enquiryId, grant = true) {
  if (!enquiryId) {
    return { success: false, error: "Enquiry ID is required." };
  }

  // Try dedicated backend endpoint if supported, without failing if not yet mounted
  await apiFetch(`/api/v1/enquiries/${encodeURIComponent(enquiryId)}/review-access`, {
    method: "PATCH",
    body: JSON.stringify({ allowReview: Boolean(grant), delivered: Boolean(grant) }),
  }).catch(() => null);

  const msg = grant
    ? "✅ Product marked as delivered — Buyer review & photo upload access granted."
    : "🔒 Product review access paused by seller.";

  return respondToEnquiry(enquiryId, msg);
}
