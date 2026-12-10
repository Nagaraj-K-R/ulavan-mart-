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

function compressImageToDataUrl(file, maxDim = 900, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(reader.result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => reject(new Error("Invalid image file"));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Could not read image file"));
    reader.readAsDataURL(file);
  });
}

export async function uploadReviewImage(file) {
  if (!file) return { success: false, error: "No image selected" };
  if (file.size > 8 * 1024 * 1024) {
    return { success: false, error: "Image must be under 8 MB" };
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

    const endpoints = [
      "/api/v1/marketplace/products/reviews/upload-image",
      "/api/v1/seller/products/upload-image",
    ];
    for (const ep of endpoints) {
      const res = await fetch(ep, { method: "POST", headers, body: formData }).catch(() => null);
      if (res && res.ok) {
        const json = await res.json().catch(() => null);
        const url = json?.data?.url || json?.url;
        if (url) return { success: true, url };
      }
    }
  } catch {
    // Fallback to client-compressed data URL
  }

  try {
    const dataUrl = await compressImageToDataUrl(file);
    return { success: true, url: dataUrl, isInline: true };
  } catch (err) {
    return { success: false, error: err?.message || "Failed to process image" };
  }
}
