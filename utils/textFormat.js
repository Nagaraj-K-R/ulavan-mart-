/**
 * Shared text formatting helpers for consistent Title Case & Sentence Case
 * across Seller Portal cards, tables, modals, and enquiries.
 */

export function formatTitleCase(text) {
  if (text === null || text === undefined) return "";
  const raw = String(text).trim();
  if (!raw) return "";
  return raw.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function formatSentenceCase(text) {
  if (text === null || text === undefined) return "";
  const raw = String(text).trim();
  if (!raw) return "";
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}
