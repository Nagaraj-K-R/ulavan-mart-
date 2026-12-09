import { apiFetch } from "./apiConfig";

export async function fetchMarketplaceProducts(filters = {}) {
  const params = new URLSearchParams();
  if (filters.category) params.set("category", filters.category);
  if (filters.subcategory) params.set("subcategory", filters.subcategory);
  if (filters.location) params.set("location", filters.location);
  if (filters.search) params.set("search", filters.search);
  if (filters.availability) params.set("availability", filters.availability);
  const qs = params.toString();
  const res = await apiFetch(`/api/v1/marketplace/products${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
  const products =
    res?.raw?.products ||
    res?.data?.products ||
    (Array.isArray(res?.data) ? res.data : []);
  return {
    success: Boolean(res?.success),
    products,
    error: res?.error,
  };
}

export async function fetchMarketplaceProductById(productId) {
  const res = await apiFetch(
    `/api/v1/marketplace/products/${encodeURIComponent(productId)}`,
    { method: "GET" }
  );
  return {
    success: Boolean(res?.success),
    product: res?.raw?.product || res?.data?.product || res?.data || null,
    error: res?.error,
  };
}

export async function fetchBuyerAccess() {
  return apiFetch("/api/v1/buyer/access", { method: "GET" });
}

export async function fetchBuyerSavedProducts() {
  return apiFetch("/api/v1/buyer/saved", { method: "GET" });
}

export async function toggleBuyerSavedProduct(productId) {
  return apiFetch("/api/v1/buyer/saved/toggle", {
    method: "POST",
    body: JSON.stringify({ productId }),
  });
}

export async function fetchBuyerProfile() {
  return apiFetch("/api/v1/buyer/profile", { method: "GET" });
}

export async function updateBuyerProfile(profileFields) {
  return apiFetch("/api/v1/buyer/profile", {
    method: "PUT",
    body: JSON.stringify(profileFields),
  });
}

export async function fetchProductReviews(productId) {
  return apiFetch(`/api/v1/marketplace/products/${encodeURIComponent(productId)}/reviews`, {
    method: "GET",
  });
}

export async function submitProductReview(productId, { rating, comment }) {
  return apiFetch(`/api/v1/marketplace/products/${encodeURIComponent(productId)}/reviews`, {
    method: "POST",
    body: JSON.stringify({ rating, comment }),
  });
}
