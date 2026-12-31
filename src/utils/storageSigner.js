import { supabase } from '../config/supabase.js';

const SIGNED_CACHE_TTL_MS = 45 * 60 * 1000; // reuse signed URLs for 45 min (valid for 60 min)
const signedCache = new Map();

/**
 * Safely extract a Supabase Storage object path from either a public or signed URL.
 * Returns null if the URL does not belong to the given bucket or contains traversal.
 */
export const extractStoragePath = (rawUrl, bucketName) => {
  if (!rawUrl || typeof rawUrl !== 'string' || !bucketName) return null;
  const trimmed = rawUrl.trim();
  const safeBucket = String(bucketName).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = trimmed.match(new RegExp(`/storage/v1/object/(?:public|sign|authenticated)/${safeBucket}/([^?#]+)`));
  if (!match || !match[1]) return null;
  let decoded = '';
  try {
    decoded = decodeURIComponent(match[1]);
  } catch {
    return null;
  }
  const clean = decoded.replace(/^\/+/, '');
  if (!clean || clean.includes('..') || clean.includes('\\') || clean.includes('\0')) {
    return null;
  }
  return clean;
};

/**
 * Batch-sign storage object paths for a private bucket using a single Supabase call.
 * Returns Map<storagePath, signedUrl>.
 */
export const signBucketPaths = async (bucketName, paths = [], expiresIn = 3600) => {
  const result = new Map();
  if (!bucketName || !Array.isArray(paths) || paths.length === 0) return result;

  const now = Date.now();
  const missing = [];
  const seen = new Set();

  for (const raw of paths) {
    const clean = String(raw || '').trim().replace(/^\/+/, '');
    if (!clean || seen.has(clean) || clean.includes('..') || clean.includes('\\') || clean.includes('\0')) {
      continue;
    }
    seen.add(clean);
    const cacheKey = `${bucketName}:${clean}`;
    const cached = signedCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      result.set(clean, cached.url);
    } else {
      missing.push(clean);
    }
  }

  if (missing.length === 0) return result;

  try {
    const { data, error } = await supabase.storage
      .from(bucketName)
      .createSignedUrls(missing, expiresIn);

    if (!error && Array.isArray(data)) {
      const ttl = Math.min(SIGNED_CACHE_TTL_MS, Math.max(60_000, (expiresIn - 120) * 1000));
      for (const item of data) {
        if (item?.path && item?.signedUrl) {
          result.set(item.path, item.signedUrl);
          signedCache.set(`${bucketName}:${item.path}`, {
            url: item.signedUrl,
            expiresAt: now + ttl,
          });
        }
      }
    }
  } catch (err) {
    console.warn(`[STORAGE_SIGNER] Failed to batch-sign ${bucketName}:`, err?.message || err);
  }

  // Keep memory cache bounded
  if (signedCache.size > 2000) {
    for (const [k, v] of signedCache) {
      if (v.expiresAt <= now) signedCache.delete(k);
    }
  }

  return result;
};

/**
 * Create a single signed URL for an uploaded file path.
 */
export const signSinglePath = async (bucketName, storagePath, expiresIn = 3600) => {
  const map = await signBucketPaths(bucketName, [storagePath], expiresIn);
  return map.get(String(storagePath || '').trim().replace(/^\/+/, '')) || null;
};

/**
 * Collect all storage paths referencing `bucketName` from a JSON-like value.
 */
const collectBucketPaths = (node, bucketName, outSet, depth = 0) => {
  if (!node || depth > 8) return;
  if (typeof node === 'string') {
    const p = extractStoragePath(node, bucketName);
    if (p) outSet.add(p);
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) collectBucketPaths(item, bucketName, outSet, depth + 1);
    return;
  }
  if (typeof node === 'object') {
    if (node instanceof Date) return;
    if (typeof node.storagePath === 'string' && node.storagePath.trim()) {
      const rawUrl = node.url || node.documentUrl || node.publicUrl || '';
      if (!rawUrl || extractStoragePath(rawUrl, bucketName)) {
        outSet.add(node.storagePath.trim().replace(/^\/+/, ''));
      }
    }
    for (const v of Object.values(node)) {
      collectBucketPaths(v, bucketName, outSet, depth + 1);
    }
  }
};

const replaceBucketUrls = (node, bucketName, signedMap, depth = 0) => {
  if (!node || depth > 8) return node;
  if (typeof node === 'string') {
    const p = extractStoragePath(node, bucketName);
    if (p && signedMap.has(p)) return signedMap.get(p);
    return node;
  }
  if (Array.isArray(node)) {
    return node.map((item) => replaceBucketUrls(item, bucketName, signedMap, depth + 1));
  }
  if (typeof node === 'object') {
    if (node instanceof Date) return node;
    const clone = {};
    for (const [k, v] of Object.entries(node)) {
      clone[k] = replaceBucketUrls(v, bucketName, signedMap, depth + 1);
    }
    return clone;
  }
  return node;
};

/**
 * Recursively replace all URLs referencing `bucketName` inside a value with fresh signed URLs,
 * issuing at most ONE batch `createSignedUrls` call for the entire payload.
 */
export const signObjectUrlsDeep = async (value, bucketName, expiresIn = 3600) => {
  if (!value || !bucketName) return value;
  const paths = new Set();
  collectBucketPaths(value, bucketName, paths);
  if (paths.size === 0) return value;
  const signedMap = await signBucketPaths(bucketName, [...paths], expiresIn);
  if (signedMap.size === 0) return value;
  return replaceBucketUrls(value, bucketName, signedMap);
};

/**
 * Strip ephemeral `?token=...` query strings from stored certificate objects so DB rows
 * always keep a canonical URL path + `storagePath` rather than expiring tokens.
 */
export const normalizeCertsForStorage = (certifications, bucketName = 'product_certificates') => {
  if (!Array.isArray(certifications)) return [];
  return certifications.map((c) => {
    if (!c || typeof c !== 'object') return c;
    const rawUrl = String(c.documentUrl || c.url || '').trim();
    const extractedPath = c.storagePath || extractStoragePath(rawUrl, bucketName) || null;
    if (!extractedPath) return c;
    const canonicalUrl = rawUrl.includes('/storage/v1/object/')
      ? rawUrl.replace(/\/storage\/v1\/object\/(?:sign|authenticated)\//, '/storage/v1/object/public/').split('?')[0]
      : rawUrl;
    return {
      ...c,
      storagePath: extractedPath,
      ...(canonicalUrl ? { documentUrl: canonicalUrl } : {}),
    };
  });
};

