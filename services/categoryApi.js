import { apiFetch } from "./apiConfig";

/**
 * Fetch all active categories from backend PostgreSQL
 * Used by Seller/Buyer Onboarding, Add Product, and Buyer Search
 * @param {"seller"|"buyer"} [role="seller"]
 */
export async function fetchActiveCategories(role = "seller") {
  const query = role === "buyer" ? "?role=buyer" : "";
  return apiFetch(`/api/v1/categories${query}`, {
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
