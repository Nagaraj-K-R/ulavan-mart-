/**
 * Ulavan Santhai - Admin API Service
 * Communicates strictly with backend endpoints for administrator operations.
 * Fetches real database buyers and sellers from /api/v1/admin/...
 */

import { apiFetch } from "./apiConfig";

/**
 * Fetch all registered mandi / commercial buyers strictly from backend
 * @returns {Promise<{ success: boolean, data: Array<object>, error?: string }>}
 */
export async function getAdminBuyers() {
  const res = await apiFetch("/api/v1/admin/buyers", {
    method: "GET",
  });
  return res;
}

/**
 * Update a buyer's profile details or administrative status
 * @param {string} buyerId
 * @param {object} updatedData
 * @returns {Promise<{ success: boolean, data: object, error?: string }>}
 */
export async function updateAdminBuyer(buyerId, updatedData = {}) {
  const cleanId = String(buyerId || "").trim();
  const res = await apiFetch(`/api/v1/admin/buyers/${cleanId}`, {
    method: "PATCH",
    body: JSON.stringify(updatedData),
  });
  return res;
}

/**
 * Fetch all registered cultivators / sellers strictly from backend
 * @returns {Promise<{ success: boolean, data: Array<object>, error?: string }>}
 */
export async function getAdminSellers() {
  const res = await apiFetch("/api/v1/admin/sellers", {
    method: "GET",
  });
  return res;
}

/**
 * Update a seller's profile details or approval status
 * @param {string} sellerId
 * @param {object} updatedData
 * @returns {Promise<{ success: boolean, data: object, error?: string }>}
 */
export async function updateAdminSeller(sellerId, updatedData = {}) {
  const cleanId = String(sellerId || "").trim();
  const res = await apiFetch(`/api/v1/admin/sellers/${cleanId}`, {
    method: "PATCH",
    body: JSON.stringify(updatedData),
  });
  return res;
}

/**
 * Fetch user-wise uploaded documents for a specific seller strictly scoped by userId
 * @param {string} userId
 * @returns {Promise<{ success: boolean, data: Array<object>, error?: string }>}
 */
export async function getSellerDocuments(userId) {
  const cleanUserId = String(userId || "").trim();
  if (!cleanUserId) {
    return { success: false, data: [], error: "Missing seller userId" };
  }
  return apiFetch(`/api/v1/admin/sellers/${encodeURIComponent(cleanUserId)}/documents`, {
    method: "GET",
  });
}

/**
 * Fetch all categories (active + inactive) for Admin Portal
 * @param {"seller"|"buyer"} [role="seller"]
 */
export async function getAdminCategories(role = "seller") {
  const query = role === "buyer" ? "?role=buyer" : "";
  return apiFetch(`/api/v1/admin/categories${query}`, {
    method: "GET",
  });
}

/**
 * Create a new category with subcategories, requiredDocuments, and dynamic schemas
 * @param {object} payload
 * @param {"seller"|"buyer"} [role="seller"]
 */
export async function createAdminCategory(payload, role = payload?.role || "seller") {
  const query = role === "buyer" ? "?role=buyer" : "";
  return apiFetch(`/api/v1/admin/categories${query}`, {
    method: "POST",
    body: JSON.stringify({ ...payload, role }),
  });
}

/**
 * Update an existing category's details or dynamic schemas
 * @param {string} categoryId
 * @param {object} payload
 * @param {"seller"|"buyer"} [role="seller"]
 */
export async function updateAdminCategory(categoryId, payload, role = payload?.role || "seller") {
  const cleanId = encodeURIComponent(String(categoryId || "").trim());
  const query = role === "buyer" ? "?role=buyer" : "";
  return apiFetch(`/api/v1/admin/categories/${cleanId}${query}`, {
    method: "PUT",
    body: JSON.stringify({ ...payload, role }),
  });
}

/**
 * Toggle category active/inactive status (soft disable — never breaks existing records)
 * @param {string} categoryId
 * @param {boolean} isActive
 * @param {"seller"|"buyer"} [role="seller"]
 */
export async function toggleAdminCategoryStatus(categoryId, isActive, role = "seller") {
  const cleanId = encodeURIComponent(String(categoryId || "").trim());
  const query = role === "buyer" ? "?role=buyer" : "";
  return apiFetch(`/api/v1/admin/categories/${cleanId}/status${query}`, {
    method: "PATCH",
    body: JSON.stringify({ isActive, role }),
  });
}

/**
 * Permanently delete a category from PostgreSQL database
 * @param {string} categoryId
 * @param {"seller"|"buyer"} [role="seller"]
 */
export async function deleteAdminCategory(categoryId, role = "seller") {
  const cleanId = encodeURIComponent(String(categoryId || "").trim());
  const query = role === "buyer" ? "?role=buyer" : "";
  return apiFetch(`/api/v1/admin/categories/${cleanId}${query}`, {
    method: "DELETE",
    body: JSON.stringify({ role }),
  });
}

/**
 * Resolve a Seller's custom "Other" classification request (MAP_EXISTING | CREATE_NEW | REJECT)
 * @param {string} sellerId
 * @param {object} payload
 */
export async function resolveSellerCategoryRequest(sellerId, payload = {}) {
  const cleanId = encodeURIComponent(String(sellerId || "").trim());
  return apiFetch(`/api/v1/admin/sellers/${cleanId}/category-request/resolve`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Admin Final Approval / Rejection for a Seller Category Unlock Request (unlocks ₹365 payment)
 */
export async function approveSellerCategoryUnlockRequest(sellerId, requestId, payload = {}) {
  const cleanSellerId = encodeURIComponent(String(sellerId || "").trim());
  const cleanReqId = encodeURIComponent(String(requestId || "").trim());
  return apiFetch(`/api/v1/admin/sellers/${cleanSellerId}/category-unlock/${cleanReqId}/approve`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateBuyerStatus(buyerId, payload = {}) {
  const cleanId = encodeURIComponent(String(buyerId || "").trim());
  return apiFetch(`/api/v1/admin/buyers/${cleanId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function resolveBuyerCategoryRequest(buyerId, payload = {}) {
  const cleanId = encodeURIComponent(String(buyerId || "").trim());
  return apiFetch(`/api/v1/admin/buyers/${cleanId}/category-request/resolve`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getAdminProducts() {
  return apiFetch("/api/v1/admin/products", { method: "GET" });
}

export async function updateAdminProductStatus(productId, { status, adminComments, reason } = {}) {
  const cleanId = encodeURIComponent(String(productId || "").trim());
  return apiFetch(`/api/v1/admin/products/${cleanId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status, adminComments, reason }),
  });
}

/**
 * Fetch all live payment transactions joined with user info for Admin Portal
 */
export async function getAdminPayments() {
  return apiFetch("/api/v1/admin/payments", {
    method: "GET",
  });
}

export async function getAdminPlans() {
  return apiFetch("/api/v1/admin/plans", {
    method: "GET",
  });
}

export async function updateAdminPlan(planId, payload = {}) {
  return apiFetch(`/api/v1/admin/plans/${encodeURIComponent(planId)}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function getAdminOverview() {
  return apiFetch("/api/v1/admin/overview", {
    method: "GET",
  });
}

export async function createAdminAuditLog(payload = {}) {
  return apiFetch("/api/v1/admin/audit-logs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Fetch all buyer <-> seller enquiries & full message timelines (strictly Admin JWT)
 */
export async function getAdminEnquiries() {
  return apiFetch("/api/v1/admin/enquiries", {
    method: "GET",
  });
}
