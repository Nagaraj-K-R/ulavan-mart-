import { resolveMediaUrl } from '../../services/sellerPortalApi';

export const BUYER_THEME = {
  bg: '#EAF7DF',
  surface: '#FFFFFF',
  surfaceSoft: '#F3FAEC',
  primary: '#11472C',
  primaryDark: '#0B311E',
  accent: '#4F9E1E',
  lime: '#DDFB6F',
  limeBorder: '#CBEB5A',
  border: '#D6E8CA',
  text: '#112A1C',
  textMuted: '#586B5E',
  amber: '#F59E0B',
  danger: '#DC2626',
};

const CAT_FALLBACK_IMAGES = [
  require('../../../assets/images/photographs/vegetables.jpg'),
  require('../../../assets/images/photographs/farmer-harvest.jpg'),
  require('../../../assets/images/photographs/coconuts.jpg'),
  require('../../../assets/images/photographs/lentils.jpg'),
  require('../../../assets/images/photographs/produce-processing.jpg'),
];

export const HERO_FALLBACK_IMAGES = [
  require('../../../assets/images/pibi/hero-1.jpg'),
  require('../../../assets/images/pibi/hero-2.jpg'),
  require('../../../assets/images/pibi/hero-3.jpg'),
  require('../../../assets/images/pibi/bulk-banner.jpg'),
];

export function getCategoryFallbackImage(catName, idx = 0) {
  const c = String(catName || '').toLowerCase();
  if (c.includes('organic') || c.includes('fruit')) return CAT_FALLBACK_IMAGES[1];
  if (c.includes('raw') || c.includes('coconut') || c.includes('seed')) return CAT_FALLBACK_IMAGES[2];
  if (c.includes('derived') || c.includes('grain') || c.includes('cereal') || c.includes('spice')) return CAT_FALLBACK_IMAGES[3];
  if (c.includes('value') || c.includes('oil') || c.includes('mix')) return CAT_FALLBACK_IMAGES[4];
  if (c.includes('veg')) return CAT_FALLBACK_IMAGES[0];
  return CAT_FALLBACK_IMAGES[Math.abs(idx) % CAT_FALLBACK_IMAGES.length];
}

export function getProductImages(product) {
  if (!product) return [];
  const rawList = [];
  if (Array.isArray(product.images)) rawList.push(...product.images);
  if (Array.isArray(product.mediaUrls)) rawList.push(...product.mediaUrls);
  if (product.imageUrl) rawList.push(product.imageUrl);
  if (product.thumbnailUrl) rawList.push(product.thumbnailUrl);
  const seen = new Set();
  const out = [];
  for (const item of rawList) {
    const raw = typeof item === 'string' ? item : item?.url || item?.uri || '';
    const resolved = resolveMediaUrl(raw);
    if (resolved && !seen.has(resolved)) {
      seen.add(resolved);
      out.push(resolved);
    }
  }
  return out;
}

export function getProductTitle(p) {
  return p?.title || p?.name || p?.productName || 'Agricultural Product';
}

export function getProductCategory(p) {
  return p?.category || p?.productCategory || p?.classification || 'Agricultural Products';
}

export function getProductOrigin(p) {
  return p?.origin || p?.district || p?.location || p?.sellerDistrict || 'India';
}

export function doesProductMatchLocations(p, selectedLocations = []) {
  if (!Array.isArray(selectedLocations) || selectedLocations.length === 0) return true;
  const fields = [
    getProductOrigin(p),
    p?.origin,
    p?.district,
    p?.location,
    p?.sellerDistrict,
    p?.state,
  ]
    .map((v) => String(v || '').trim().toLowerCase())
    .filter(Boolean);

  return selectedLocations.some((loc) => {
    const target = String(loc || '').trim().toLowerCase();
    if (!target || target === 'all' || target === 'all india') return true;
    return fields.some((f) => f === target || f.includes(target) || target.includes(f));
  });
}

export function getProductSellerName(p) {
  return p?.sellerName || p?.seller?.businessName || p?.seller?.name || 'Verified Seller';
}

export function getProductSellerType(p) {
  const raw = p?.sellerType ?? p?.seller?.sellerType;
  if (Array.isArray(raw)) {
    const joined = raw
      .map((item) => String(item || '').trim())
      .filter(Boolean)
      .join(', ');
    return joined || 'Verified Producer';
  }
  const str = String(raw || '').trim();
  return str || 'Verified Producer';
}

export function getProductSellerId(p) {
  return String(p?.sellerId || p?.seller?.id || p?.userId || 'seller_verified');
}

export function getProductMoq(p) {
  if (p?.moq && typeof p.moq === 'object') {
    const q = p.moq.quantity ?? p.moq.qty ?? p.moq.minQty ?? p.moq.value;
    if (q !== undefined && q !== null && q !== '') {
      const n = Number(String(q).replace(/[^0-9.]/g, ''));
      if (Number.isFinite(n) && n > 0) return String(n);
    }
  }
  const val = p?.moq ?? p?.minOrderQty ?? p?.minimumOrderQuantity ?? 1;
  const cleaned = Number(String(val).replace(/[^0-9.]/g, ''));
  return Number.isFinite(cleaned) && cleaned > 0 ? String(cleaned) : '1';
}

export function getProductUnit(p) {
  if (p?.moq && typeof p.moq === 'object' && p.moq.unit) {
    return String(p.moq.unit).trim() || 'kg';
  }
  return String(p?.unit || 'kg').trim() || 'kg';
}

export function getProductAvailability(p) {
  const raw = String(p?.availability || p?.availabilityStatus || 'Available').trim();
  return raw || 'Available';
}

export function getProductGrade(p) {
  return p?.qualityGrade || p?.grade || 'Standard';
}

export function isProductOrganic(p) {
  if (p?.isOrganic === true) return true;
  const g = String(p?.organicStatus || p?.qualityGrade || p?.category || '').toLowerCase();
  return g.includes('organic');
}

export function formatEnquiryStatus(st) {
  const u = String(st || 'SENT').toUpperCase();
  if (u === 'RESPONDED' || u === 'ANSWERED' || u === 'REPLIED') return 'Responded';
  if (u === 'SEEN' || u === 'OPEN') return 'Seen';
  return 'Sent';
}

export function formatDateShort(dt) {
  if (!dt) return 'Recent';
  try {
    return new Date(dt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  } catch {
    return 'Recent';
  }
}

export function formatTimeShort(dt) {
  if (!dt) return 'Just now';
  try {
    return new Date(dt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'Just now';
  }
}

