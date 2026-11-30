import { apiFetch } from "./apiConfig";

/**
 * Fetch all active categories from backend PostgreSQL
 * Used by Seller Onboarding, Add Product, and Buyer Search
 */
export async function fetchActiveCategories() {
  return apiFetch("/api/v1/categories", {
    method: "GET",
  });
}

/**
 * Fetch the currently logged-in seller's unlocked/paid category IDs
 * Used by Add Product to show unlocked vs locked categories
 */
export async function fetchSellerUnlockedCategories() {
  return apiFetch("/api/v1/seller/unlocked-categories", {
    method: "GET",
  });
}
