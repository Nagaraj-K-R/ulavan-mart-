"use client";

export const TAB_ID_HEADER = "x-ulavan-tab-id";
const WINDOW_NAME_PREFIX = "ulavan_tab:";
let inMemoryTabId = "";

function generateSafeTabId() {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      const bytes = new Uint8Array(6);
      crypto.getRandomValues(bytes);
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      return `t_${hex}`;
    }
  } catch {
    // ignore crypto fallback
  }
  return `t_${Math.random().toString(36).slice(2, 14)}`;
}

/**
 * Returns a stable, strictly per-tab identifier stored ONLY in the tab's window.name
 * and JS module memory (never in localStorage or sessionStorage).
 * Each browser tab has its own isolated window.name, preventing two open tabs from
 * overwriting each other's authenticated user session.
 */
export function getTabId() {
  if (typeof window === "undefined") return "";
  if (inMemoryTabId) return inMemoryTabId;

  try {
    const curName = String(window.name || "");
    if (curName.startsWith(WINDOW_NAME_PREFIX)) {
      const candidate = curName.slice(WINDOW_NAME_PREFIX.length).trim();
      if (/^[a-zA-Z0-9_-]{4,32}$/.test(candidate)) {
        inMemoryTabId = candidate;
        return inMemoryTabId;
      }
    }
    const freshId = generateSafeTabId();
    inMemoryTabId = freshId;
    window.name = `${WINDOW_NAME_PREFIX}${freshId}`;
    return freshId;
  } catch {
    if (!inMemoryTabId) {
      inMemoryTabId = generateSafeTabId();
    }
    return inMemoryTabId;
  }
}

export function getTabHeaders(extraHeaders = {}) {
  const tabId = getTabId();
  return tabId ? { [TAB_ID_HEADER]: tabId, ...extraHeaders } : { ...extraHeaders };
}

