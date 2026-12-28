/**
 * Ulavan Santhai - Centralized Dynamic API Configuration & Request Helper
 * Relies on HttpOnly cookies forwarded securely by the Next.js server proxy.
 * Never reads or stores JWT tokens or DB rows in localStorage/sessionStorage.
 */

import { getTabHeaders } from "./tabSession";

export const API_BASE_URL =
  typeof window !== "undefined"
    ? ""
    : (process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || "").trim().replace(/\/+$/, "");

/**
 * Standard dynamic API request wrapper with same-origin HttpOnly cookie credentials
 * and zero-cache guarantee.
 */
export async function apiFetch(endpoint, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-cache, no-store, must-revalidate",
    Pragma: "no-cache",
    Expires: "0",
    ...getTabHeaders(),
    ...options.headers,
  };

  try {
    const targetUrl = API_BASE_URL ? `${API_BASE_URL}${endpoint}` : endpoint;
    const res = await fetch(targetUrl, {
      ...options,
      headers,
      credentials: "same-origin",
      cache: "no-store",
    });

    if (res.ok) {
      const json = await res.json().catch(() => null);
      return {
        success: true,
        status: res.status,
        data: json?.data !== undefined ? json.data : json,
        raw: json,
      };
    }

    const errData = await res.json().catch(() => null);
    const errorMessage =
      errData?.message ||
      errData?.error ||
      `Backend request failed with status ${res.status}`;

    return {
      success: false,
      status: res.status,
      error: errorMessage,
      data: null,
      raw: errData,
    };
  } catch (networkError) {
    console.warn(`[UlavanSanthai API] Network error calling ${endpoint}:`, networkError.message);
    return {
      success: false,
      status: 0,
      error: networkError.message || "Backend server unreachable. Please verify network and backend service.",
      data: null,
    };
  }
}
