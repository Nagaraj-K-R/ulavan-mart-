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

export async function submitProductReview(productId, { rating, comment, images }) {
  const cleanImages = Array.isArray(images) ? images.filter(Boolean) : [];
  return apiFetch(`/api/v1/marketplace/products/${encodeURIComponent(productId)}/reviews`, {
    method: "POST",
    body: JSON.stringify({
      rating,
      comment,
      images: cleanImages,
      imageUrl: cleanImages[0] || undefined,
    }),
  });
}

export async function uploadReviewImage(file) {
  if (!file) return { success: false, error: "No image selected" };
  if (file.size > 5 * 1024 * 1024) {
    return { success: false, error: "Image must be under 5 MB" };
  }

  try {
    const formData = new FormData();
    formData.append("file", file);

    const headers = {};
    if (typeof window !== "undefined") {
      const token =
        sessionStorage.getItem("ulavan_auth_token") ||
        localStorage.getItem("ulavan_auth_token") ||
        sessionStorage.getItem("token") ||
        localStorage.getItem("token");
      if (token) headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch("/api/v1/marketplace/products/reviews/upload-image", {
      method: "POST",
      headers,
      body: formData,
    });
    const json = await res.json().catch(() => null);
    const url = json?.data?.url || json?.url;
    if (res.ok && json?.success && url) {
      return { success: true, url };
    }
    return { success: false, error: json?.message || "Failed to upload review image." };
  } catch (err) {
    return { success: false, error: err?.message || "Failed to upload review image." };
  }
}

export async function recordBuyerQuantityAccess(payload) {
  return apiFetch("/api/v1/buyer/quantity-access", {
    method: "POST",
    body: JSON.stringify(payload || {}),
  });
}

export async function unlockBuyerSellerAccess({ sellerId, productId } = {}) {
  return apiFetch("/api/v1/buyer/sellers/unlock", {
    method: "POST",
    body: JSON.stringify({ sellerId, productId }),
  });
}
