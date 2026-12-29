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
 * Edit an existing message (sender only, persisted in PostgreSQL)
 */
export async function editEnquiryMessage(enquiryId, messageId, messageText) {
  if (!enquiryId || !messageId) {
    return { success: false, error: "Enquiry ID and Message ID are required." };
  }
  const clean = String(messageText || "").trim();
  if (!clean) {
    return { success: false, error: "Message text cannot be empty." };
  }
  return apiFetch(
    `/api/v1/enquiries/${encodeURIComponent(enquiryId)}/messages/${encodeURIComponent(messageId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ message: clean }),
    }
  );
}

/**
 * Soft-delete an existing message (sender only, persisted in PostgreSQL)
 */
export async function deleteEnquiryMessage(enquiryId, messageId) {
  if (!enquiryId || !messageId) {
    return { success: false, error: "Enquiry ID and Message ID are required." };
  }
  return apiFetch(
    `/api/v1/enquiries/${encodeURIComponent(enquiryId)}/messages/${encodeURIComponent(messageId)}`,
    {
      method: "DELETE",
    }
  );
}

/**
 * Toggle or remove an emoji reaction on a message (persisted in PostgreSQL)
 */
export async function reactToEnquiryMessage(enquiryId, messageId, emoji) {
  if (!enquiryId || !messageId) {
    return { success: false, error: "Enquiry ID and Message ID are required." };
  }
  return apiFetch(
    `/api/v1/enquiries/${encodeURIComponent(enquiryId)}/messages/${encodeURIComponent(messageId)}/react`,
    {
      method: "POST",
      body: JSON.stringify({ emoji: emoji || "" }),
    }
  );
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
  return Boolean(
    enquiry.reviewAllowed === true ||
    enquiry.canReview === true ||
    enquiry.reviewAccessGranted === true ||
    enquiry.delivered === true
  );
}

/**
 * Seller marks product as delivered and grants/pauses buyer review & photo upload access
 */
export async function grantBuyerReviewAccess(enquiryId, grant = true) {
  if (!enquiryId) {
    return { success: false, error: "Enquiry ID is required." };
  }

  return apiFetch(`/api/v1/enquiries/${encodeURIComponent(enquiryId)}/review-access`, {
    method: "PATCH",
    body: JSON.stringify({ allowReview: Boolean(grant), delivered: Boolean(grant) }),
  });
}
