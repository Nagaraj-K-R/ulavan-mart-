import { Platform } from 'react-native';
import { getBaseUrl } from '../config/api';
import { fetchLiveUser, getSessionCache } from './authService';

export const SELLER_CATEGORIES_LIST = [];

export const TAMIL_NADU_DISTRICTS = [
  'Ariyalur', 'Chengalpattu', 'Chennai', 'Coimbatore', 'Cuddalore',
  'Dharmapuri', 'Dindigul', 'Erode', 'Kallakurichi', 'Kanchipuram',
  'Kanyakumari', 'Karur', 'Krishnagiri', 'Madurai', 'Mayiladuthurai',
  'Nagapattinam', 'Namakkal', 'Nilgiris', 'Perambalur', 'Pudukkottai',
  'Ramanathapuram', 'Ranipet', 'Salem', 'Sivaganga', 'Tenkasi',
  'Thanjavur', 'Theni', 'Thoothukudi', 'Tiruchirappalli', 'Tirunelveli',
  'Tirupathur', 'Tiruppur', 'Tiruvallur', 'Tiruvannamalai', 'Tiruvarur',
  'Vellore', 'Viluppuram', 'Virudhunagar',
];

function authHeaders(tokenOverride, sellerIdOverride) {
  const cache = getSessionCache();
  const token = tokenOverride || cache?.token || '';
  const sellerId =
    sellerIdOverride ||
    cache?.user?.id ||
    cache?.user?.userId ||
    cache?.user?.sellerId ||
    '';

  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (sellerId) {
    headers['x-seller-id'] = String(sellerId);
    headers['x-user-id'] = String(sellerId);
  }
  return headers;
}

async function apiRequest(path, { method = 'GET', body, token, sellerId, timeoutMs = 12000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const url = `${getBaseUrl()}${path}`;

  try {
    const res = await fetch(url, {
      method,
      headers: authHeaders(token, sellerId),
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    clearTimeout(timer);

    const json = await res.json().catch(() => null);
    if (res.ok && json?.success !== false) {
      return {
        success: true,
        status: res.status,
        data: json?.data !== undefined ? json.data : json,
        raw: json,
      };
    }

    return {
      success: false,
      status: res.status,
      error: json?.message || json?.error || `Request failed (${res.status})`,
      data: null,
      raw: json,
    };
  } catch (err) {
    clearTimeout(timer);
    return {
      success: false,
      status: 0,
      error: err.name === 'AbortError'
        ? 'Connection timed out while contacting backend.'
        : err.message || 'Network request failed.',
      data: null,
    };
  }
}

export function formatListingStatus(status) {
  const map = {
    DRAFT: 'Draft',
    SUBMITTED: 'Submitted',
    UNDER_REVIEW: 'Under Review',
    APPROVED: 'Approved',
    PUBLISHED: 'Published',
    ACTIVE: 'Published',
    LIVE: 'Published',
    REJECTED: 'Rejected',
    INACTIVE: 'Inactive',
    EXPIRED: 'Expired / Unavailable',
    NEW: 'New',
    OPEN: 'New',
    PENDING: 'New',
    UNREAD: 'New',
    REPLIED: 'Replied',
    RESPONDED: 'Replied',
    ANSWERED: 'Replied',
    CLOSED: 'Closed',
    RESOLVED: 'Closed',
  };
  const key = String(status || '').trim().toUpperCase();
  return map[key] || status || 'Draft';
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function parseValidDate(val) {
  if (!val) return null;
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? null : val;
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof val === 'string') {
    const clean = val.trim();
    if (
      !clean ||
      /^(active|pending|expired|1 year|\d+\s*days?)/i.test(clean)
    ) {
      return null;
    }
    const d = new Date(clean);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function toUtcDayMs(date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

export function computeRemainingDaysFromDates({
  startDate = null,
  expiryDate = null,
  durationDays = 365,
  fallbackDays = null,
  now = new Date(),
} = {}) {
  const cleanDuration = Number(durationDays) > 0 ? Math.round(Number(durationDays)) : 365;
  const startObj = parseValidDate(startDate);
  let expiryObj = parseValidDate(expiryDate);
  let resolvedStartObj = startObj;
  let daysRemaining;

  if (expiryObj) {
    daysRemaining = Math.max(
      0,
      Math.round((toUtcDayMs(expiryObj) - toUtcDayMs(now)) / MS_PER_DAY)
    );
    if (!resolvedStartObj) {
      resolvedStartObj = new Date(expiryObj.getTime() - cleanDuration * MS_PER_DAY);
    }
  } else if (startObj) {
    const elapsedDays = Math.max(
      0,
      Math.round((toUtcDayMs(now) - toUtcDayMs(startObj)) / MS_PER_DAY)
    );
    daysRemaining = Math.max(0, cleanDuration - elapsedDays);
    expiryObj = new Date(startObj.getTime() + cleanDuration * MS_PER_DAY);
  } else if (fallbackDays !== null && fallbackDays !== undefined && Number.isFinite(Number(fallbackDays))) {
    daysRemaining = Math.max(0, Math.round(Number(fallbackDays)));
  } else {
    daysRemaining = cleanDuration;
  }

  return {
    durationDays: cleanDuration,
    daysRemaining,
    startDateObj: resolvedStartObj,
    expiryDateObj: expiryObj,
  };
}

function extractApiList(res, keys = []) {
  if (Array.isArray(res?.data)) return res.data;
  for (const key of keys) {
    if (Array.isArray(res?.data?.[key])) return res.data[key];
    if (Array.isArray(res?.raw?.[key])) return res.raw[key];
  }
  if (Array.isArray(res?.raw)) return res.raw;
  return null;
}

const normalizeKey = (val) =>
  String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');

export function resolveUnlockedSellerCategories(user, profile, categoryList = []) {
  const tokens = [];
  const collect = (val) => {
    if (!val) return;
    if (Array.isArray(val)) {
      val.forEach(collect);
    } else if (typeof val === 'string') {
      val
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean)
        .forEach((p) => tokens.push(p));
    }
  };

  if (profile) {
    collect(profile.unlockedCategories);
    collect(profile.sellerTypes);
    collect(profile.sellerType);
    collect(profile.categoryDetails?.sellerTypes);
  }
  if (user) {
    const sellerData = user.sellerData || {};
    collect(sellerData.unlockedCategories);
    collect(user.unlockedCategories);
    collect(sellerData.sellerTypes);
    collect(user.sellerTypes);
    collect(sellerData.sellerType);
    collect(user.sellerType);
    collect(user.classification);
    collect(user.classifications);
  }

  const out = [];
  const seen = new Set();
  for (const token of tokens) {
    const norm = normalizeKey(token);
    const matched = categoryList.find((c) => {
      const codeNorm = normalizeKey(c.code || c.name);
      const nameNorm = normalizeKey(c.name);
      const idNorm = normalizeKey(c.id);
      return norm === codeNorm || norm === nameNorm || norm === idNorm;
    });
    const label = matched ? matched.name || matched.code : token;
    if (label && !seen.has(label)) {
      seen.add(label);
      out.push(label);
    }
  }
  return out;
}

export function buildSellerProfileSummary(
  user,
  dashboardData,
  planInfo,
  categoryList = [],
  paymentHistory = [],
  localActivatedAt = null
) {
  const dashSeller = dashboardData?.seller || {};
  const dashProfile = dashboardData?.profile || {};
  const dashSub = dashboardData?.subscription || {};
  const userSub = user?.subscription || user?.sellerSubscription || {};
  const sessionSellerData = user?.sellerData || {};
  const categoryDetails = dashProfile?.categoryDetails || {};

  const sellerTypes = resolveUnlockedSellerCategories(
    user,
    dashProfile,
    categoryList
  );
  const rawPrimary = dashProfile.sellerType || sellerTypes[0] || sessionSellerData.sellerType || '';
  const primaryMatched = categoryList.find((c) => {
    const norm = normalizeKey(rawPrimary);
    return (
      norm &&
      (norm === normalizeKey(c.code || c.name) ||
        norm === normalizeKey(c.name) ||
        norm === normalizeKey(c.id))
    );
  });
  const primaryType =
    (primaryMatched ? primaryMatched.name || primaryMatched.code : '') ||
    sellerTypes[0] ||
    rawPrimary;

  const businessName =
    dashProfile.businessName ||
    sessionSellerData.farmerFarmName ||
    sessionSellerData.fpoName ||
    sessionSellerData.organicFarmName ||
    sessionSellerData.rawProviderName ||
    sessionSellerData.ingProducerName ||
    sessionSellerData.mfgSellerName ||
    sessionSellerData.vaBrandName ||
    sessionSellerData.otherSellerName ||
    sessionSellerData.businessName ||
    dashSeller.name ||
    user?.name ||
    user?.username ||
    'Seller';

  const displayOwnerName = dashSeller.name || user?.name || businessName;
  const initials = String(displayOwnerName || businessName || 'S')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const rawMobile = dashSeller.mobile || user?.mobile || '';
  const cleanDigits = String(rawMobile).replace(/\D/g, '');
  const formattedPhone = cleanDigits ? `+91 ${cleanDigits.slice(-10)}` : '';

  const roleCount = Math.max(1, sellerTypes.length || Number(sessionSellerData.roleCount) || 1);
  const unitPrice = planInfo?.amountRupees ? Math.round(Number(planInfo.amountRupees)) : 365;
  const totalAmount = Number(dashSub?.totalAmount) || unitPrice * roleCount;
  const rawDurationDays =
    Number(dashSub?.durationDays ?? userSub?.durationDays ?? planInfo?.durationDays) || 365;

  const latestPaidFromHistory = (Array.isArray(paymentHistory) ? paymentHistory : [])
    .filter((p) => p && p.paidAtRaw && String(p.status || '').toLowerCase() !== 'failed')
    .reduce((latest, p) => {
      const candidate = parseValidDate(p.paidAtRaw);
      if (!candidate) return latest;
      if (!latest || candidate.getTime() > latest.getTime()) return candidate;
      return latest;
    }, null);

  const candidateStartDate =
    dashSub?.paidAt ||
    dashSub?.activatedAt ||
    dashSub?.startDate ||
    dashSub?.startedAt ||
    userSub?.paidAt ||
    userSub?.activatedAt ||
    userSub?.startDate ||
    user?.latestPayment?.paidAt ||
    user?.latestPayment?.createdAt ||
    user?.sellerPaidAt ||
    latestPaidFromHistory ||
    dashProfile?.paidAt ||
    dashProfile?.activatedAt ||
    dashProfile?.approvedAt ||
    dashProfile?.createdAt ||
    user?.sellerData?.updatedAt ||
    user?.sellerData?.createdAt ||
    user?.createdAt ||
    localActivatedAt ||
    null;

  const candidateExpiryDate =
    dashSub?.expiresAt ||
    dashSub?.expiryDate ||
    dashSub?.validUntil ||
    dashSub?.endDate ||
    userSub?.expiresAt ||
    userSub?.expiryDate ||
    user?.sellerExpiresAt ||
    user?.expiresAt ||
    dashProfile?.expiresAt ||
    dashProfile?.subscriptionExpiresAt ||
    null;

  const timeline = computeRemainingDaysFromDates({
    startDate: candidateStartDate,
    expiryDate: candidateExpiryDate,
    durationDays: rawDurationDays,
    fallbackDays: dashSub?.daysRemaining ?? userSub?.daysRemaining ?? null,
  });

  const isPendingPayment =
    user?.sellerPaid === false &&
    !user?.sellerOnboarded &&
    !user?.sellerApproved &&
    !latestPaidFromHistory;

  const explicitSubStatus = dashSub?.status || userSub?.status;
  const subStatus = isPendingPayment
    ? 'Pending Payment'
    : timeline.daysRemaining <= 0 && (timeline.expiryDateObj || timeline.startDateObj)
      ? 'Expired'
      : explicitSubStatus && !['pending'].includes(String(explicitSubStatus).toLowerCase())
        ? formatListingStatus(explicitSubStatus)
        : 'Active';

  const rawAccountStatus =
    dashboardData?.accountStatus ||
    dashProfile?.status ||
    user?.sellerStatus ||
    user?.status ||
    'Active';
  const accountStatusNorm = String(rawAccountStatus).trim().toLowerCase();
  const accountStatus =
    accountStatusNorm === 'approved' || accountStatusNorm === 'active'
      ? 'Active'
      : formatListingStatus(rawAccountStatus);
  const accountVerified =
    Boolean(
      user?.sellerApproved ||
        ['approved', 'active', 'verified'].includes(accountStatusNorm)
    ) && Boolean(businessName && businessName !== 'Seller');

  const formatShortDate = (d) =>
    d
      ? d.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '';

  const gstOrFssai = dashProfile.fssaiNumber
    ? { type: 'FSSAI Food License', num: dashProfile.fssaiNumber }
    : dashProfile.gstin
      ? { type: 'GSTIN Registration', num: dashProfile.gstin }
      : { type: '', num: '' };

  return {
    id: dashSeller.id || user?.id || '',
    ownerName: displayOwnerName,
    businessName,
    sellerType: primaryType,
    sellerTypes: sellerTypes.length > 0 ? sellerTypes : primaryType ? [primaryType] : [],
    unlockedCategories: sellerTypes.length > 0 ? sellerTypes : primaryType ? [primaryType] : [],
    avatarInitials: initials || 'S',
    email: dashSeller.email || user?.email || '',
    phone: formattedPhone,
    businessDetails:
      categoryDetails.otherActivity ||
      dashProfile.otherActivity ||
      dashProfile.primaryProducts ||
      sessionSellerData.otherActivity ||
      '',
    address: dashProfile.farmAddress || sessionSellerData.farmAddress || '',
    city: dashProfile.village || sessionSellerData.village || '',
    district: dashProfile.district || sessionSellerData.district || 'Coimbatore',
    state: dashProfile.state || sessionSellerData.state || 'Tamil Nadu',
    pinCode: dashProfile.pinCode || sessionSellerData.pinCode || '',
    onboardingDetails:
      dashProfile.onboardingDetails ||
      sessionSellerData.onboardingDetails ||
      {},
    gstin: dashProfile.gstin || sessionSellerData.gstin || '',
    fssaiNumber: dashProfile.fssaiNumber || sessionSellerData.fssaiNumber || '',
    documents:
      (Array.isArray(dashProfile.documents) && dashProfile.documents.length > 0)
        ? dashProfile.documents
        : (Array.isArray(dashboardData?.documents) && dashboardData.documents.length > 0)
          ? dashboardData.documents
          : (Array.isArray(user?.documents) && user.documents.length > 0)
            ? user.documents
            : (Array.isArray(user?.sellerData?.documents) && user.sellerData.documents.length > 0)
              ? user.sellerData.documents
              : (dashProfile.documents && typeof dashProfile.documents === 'object')
                ? dashProfile.documents
                : (dashboardData?.documents && typeof dashboardData.documents === 'object')
                  ? dashboardData.documents
                  : (user?.sellerData?.documents && typeof user.sellerData.documents === 'object')
                    ? user.sellerData.documents
                    : [],
    categories:
      (Array.isArray(categoryDetails.crops) && categoryDetails.crops.length > 0)
        ? categoryDetails.crops
        : (Array.isArray(sessionSellerData.farmerCrops) && sessionSellerData.farmerCrops.length > 0)
          ? sessionSellerData.farmerCrops
          : sellerTypes.length > 0
            ? sellerTypes
            : primaryType
              ? [primaryType]
              : [],
    licenseType: dashProfile.licenseType || gstOrFssai.type,
    licenseNumber: dashProfile.licenseNumber || gstOrFssai.num,
    accountStatus,
    accountVerified,
    approvedDate: dashProfile.createdAt
      ? formatShortDate(new Date(dashProfile.createdAt))
      : 'Active',
    useAsBuyerToo: Boolean(user?.buyerOnboarded || user?.buyerPaid || user?.useAsBuyerToo),
    emailVerified: user?.isVerified !== false,
    mobileVerified: Boolean(user?.mobileVerified),
    notificationChannels: user?.notificationChannels || {
      inApp: true,
      email: true,
      sms: false,
      push: true,
    },
    subscription: {
      status: subStatus,
      plan: dashSub?.plan || planInfo?.name || 'Seller plan',
      price: `₹${totalAmount} / year`,
      unitPrice,
      totalAmount,
      roleCount,
      duration: timeline.durationDays >= 365 ? '1 year' : `${timeline.durationDays} days`,
      durationDays: timeline.durationDays,
      startDate: formatShortDate(timeline.startDateObj) || 'Active',
      expiryDate:
        formatShortDate(timeline.expiryDateObj) ||
        `${timeline.durationDays} days from activation`,
      daysRemaining: timeline.daysRemaining,
    },
    rawProfile: dashProfile,
  };
}

export async function fetchSellerDashboard(token, user) {
  const sellerId = user?.id || user?.userId;
  const [liveUserRes, dashRes] = await Promise.all([
    token ? fetchLiveUser(token) : Promise.resolve(null),
    apiRequest('/api/v1/seller/dashboard', { token, sellerId }),
  ]);

  return {
    liveUser: liveUserRes?.success ? liveUserRes.data : null,
    dashboard: dashRes?.success ? dashRes.data : null,
    dashboardError: dashRes?.success ? null : dashRes?.error,
    status: dashRes?.status,
  };
}

export async function fetchSellerPlans(token) {
  const res = await apiRequest('/api/v1/payments/plans?role=SELLER', { token });
  const plans = res?.raw?.plans || res?.data?.plans || (Array.isArray(res?.data) ? res.data : []);
  if (res.success && Array.isArray(plans) && plans.length > 0) {
    return plans[0];
  }
  return null;
}

export function normalizeSellerProduct(p) {
  const primaryImg = p.images?.find((img) => img.isPrimary) || p.images?.[0];
  const originStr =
    p.originLocation?.placeOfOrigin ||
    p.originLocation?.productionLocation ||
    'Tamil Nadu';
  const moqStr = p.moq?.quantity
    ? `${p.moq.quantity} ${p.moq.unit || 'kg'}`
    : '1 kg';

  return {
    id: p.id,
    name: p.name,
    type: p.productType || p.variety || 'Agricultural Produce',
    productType: p.productType || '',
    variety: p.variety || '',
    qualityGrade: p.qualityGrade || '',
    size: p.size || '',
    description: p.description || '',
    category: p.category,
    subcategory: p.subcategory || '',
    origin: originStr,
    originLocation: p.originLocation || {},
    moq: moqStr,
    moqData: p.moq || {},
    processing: p.processing || {},
    specifications: Array.isArray(p.specifications) ? p.specifications : [],
    otherAttributes: Array.isArray(p.otherAttributes) ? p.otherAttributes : [],
    certifications: Array.isArray(p.certifications) ? p.certifications : [],
    images: Array.isArray(p.images) ? p.images : [],
    availability: p.moq?.availability || 'Available',
    rawStatus: String(p.status || 'DRAFT').toUpperCase(),
    listingStatus: formatListingStatus(p.status),
    image: primaryImg?.url || '',
    adminComments: p.adminComments || '',
    views: Number(p.views ?? p.viewCount ?? p.clicks ?? p.impressions ?? 0) || 0,
    createdAt: p.createdAt || p.updatedAt || null,
    raw: p,
  };
}

export async function fetchSellerProducts(filters = {}, token, sellerId) {
  const qs = [];
  if (filters.search) qs.push(`search=${encodeURIComponent(filters.search)}`);
  if (filters.category && filters.category !== 'All categories') {
    qs.push(`category=${encodeURIComponent(filters.category)}`);
  }
  if (filters.status && filters.status !== 'All statuses') {
    qs.push(`status=${encodeURIComponent(filters.status)}`);
  }
  if (filters.availability && filters.availability !== 'All') {
    qs.push(`availability=${encodeURIComponent(filters.availability)}`);
  }
  const path = `/api/v1/seller/products${qs.length ? `?${qs.join('&')}` : ''}`;
  const res = await apiRequest(path, { token, sellerId });

  const rawProducts = extractApiList(res, ['products', 'items']) || [];
  if (res.success && Array.isArray(rawProducts)) {
    const normalized = rawProducts.map(normalizeSellerProduct);

    return {
      success: true,
      data: normalized,
      count: res?.raw?.count || normalized.length,
    };
  }

  return {
    success: false,
    data: [],
    error: res.error || 'Could not load products.',
  };
}

export async function fetchProductCategories(token) {
  const res = await apiRequest('/api/v1/seller/products/categories', { token });
  const dbCategories = res?.raw?.categories || res?.data?.categories || [];
  return {
    success: res.success,
    dbCategories: Array.isArray(dbCategories) ? dbCategories : [],
  };
}

export async function uploadProductMedia(asset, kind = 'image', token, sellerId) {
  if (!asset) return { success: false, error: 'No file selected.' };
  if (asset.url && !asset.uri && !asset.file) {
    return { success: true, url: asset.url, data: asset };
  }

  const endpointPath =
    kind === 'certificate'
      ? '/api/v1/seller/products/upload-certificate'
      : '/api/v1/seller/products/upload-image';

  const ext = String(asset.name || '').split('.').pop().toLowerCase();
  const rawMime =
    asset.mimeType ||
    {
      pdf: 'application/pdf',
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
    }[ext] ||
    (kind === 'certificate' ? 'application/pdf' : 'image/jpeg');
  const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;

  let uploadName = asset.name || `${kind}_${Date.now()}`;
  if (!/\.[a-z0-9]+$/i.test(uploadName)) {
    uploadName += mimeType === 'application/pdf' ? '.pdf' : '.jpg';
  }

  const formData = new FormData();
  if (sellerId) formData.append('sellerId', String(sellerId));

  if (Platform.OS === 'web' && asset.file) {
    formData.append('file', asset.file, uploadName);
  } else {
    formData.append('file', {
      uri: asset.uri,
      type: mimeType,
      name: uploadName,
    });
  }

  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${getBaseUrl()}${endpointPath}`);
    xhr.timeout = 30000;
    xhr.setRequestHeader('Accept', 'application/json');
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    if (sellerId) {
      xhr.setRequestHeader('x-seller-id', String(sellerId));
      xhr.setRequestHeader('x-user-id', String(sellerId));
    }

    xhr.onload = () => {
      let json = null;
      try {
        json = JSON.parse(xhr.responseText || 'null');
      } catch {
        json = null;
      }
      const uploadedUrl = json?.data?.url || json?.url;
      if (xhr.status >= 200 && xhr.status < 300 && json?.success !== false && uploadedUrl) {
        resolve({ success: true, url: uploadedUrl, data: json.data || json });
      } else {
        resolve({
          success: false,
          error: json?.message || json?.error || `Upload failed (${xhr.status})`,
        });
      }
    };

    xhr.onerror = () => {
      resolve({ success: false, error: 'Network error while uploading file.' });
    };

    xhr.ontimeout = () => {
      resolve({ success: false, error: 'File upload timed out.' });
    };

    xhr.send(formData);
  });
}

export async function saveSellerProduct(formData, { isDraft = false, editId = null, token, sellerId }) {
  const uploadedImages = [];
  if (Array.isArray(formData.images)) {
    for (const img of formData.images) {
      if (img.file || (img.uri && !img.url?.startsWith('http'))) {
        const up = await uploadProductMedia(img.file ? img : { ...img, uri: img.uri }, 'image', token, sellerId);
        if (!up.success) return up;
        uploadedImages.push({
          id: up.data?.id || img.id,
          url: up.url,
          fileName: img.name || up.data?.fileName || 'product.jpg',
          isPrimary: Boolean(img.isPrimary),
        });
      } else if (img.url) {
        uploadedImages.push({
          id: img.id,
          url: img.url,
          fileName: img.name || img.fileName || 'product.jpg',
          isPrimary: Boolean(img.isPrimary),
        });
      }
    }
  }

  if (uploadedImages.length > 0 && !uploadedImages.some((i) => i.isPrimary)) {
    uploadedImages[0].isPrimary = true;
  }

  const uploadedCerts = [];
  if (Array.isArray(formData.certifications)) {
    for (const cert of formData.certifications) {
      let docUrl = cert.documentUrl || null;
      if (cert.documentAsset && !String(docUrl || '').startsWith('http')) {
        const up = await uploadProductMedia(cert.documentAsset, 'certificate', token, sellerId);
        if (!up.success) return up;
        docUrl = up.url;
      }

      if (cert.name || cert.number || cert.authority || docUrl) {
        uploadedCerts.push({
          id: cert.id,
          certificationName: cert.name || '',
          certificationNumber: cert.number || '',
          issuingAuthority: cert.authority || '',
          validFrom: cert.validFrom || '',
          validUntil: cert.validUntil || '',
          documentUrl: docUrl,
          documentName: cert.documentName || '',
        });
      }
    }
  }

  const payload = {
    status: isDraft ? 'DRAFT' : 'SUBMITTED',
    sellerId: sellerId || undefined,
    name: String(formData.productName || '').trim(),
    categoryId: formData.categoryId || null,
    category: String(formData.productCategory || '').trim(),
    dynamicFields: formData.dynamicFields || {},
    subcategory: formData.productSubcategory || null,
    productType: String(formData.productType || '').trim() || null,
    variety: String(formData.variety || '').trim() || null,
    qualityGrade:
      formData.qualityGrade && formData.qualityGrade !== 'Select grade'
        ? formData.qualityGrade
        : null,
    size: String(formData.size || '').trim() || null,
    description: String(formData.productDescription || '').trim(),
    images: uploadedImages,
    originLocation: {
      placeOfOrigin: String(formData.placeOfOrigin || '').trim() || null,
      productionLocation: String(formData.productionLocation || '').trim() || null,
      processingLocation: String(formData.processingLocation || '').trim() || null,
      manufacturingLocation: String(formData.manufacturingLocation || '').trim() || null,
      sellerLocation: formData.sellerLocation || null,
    },
    moq: {
      quantity: formData.moqQty ? Number(formData.moqQty) : null,
      unit: formData.moqUnit || 'kg',
      variesBy:
        formData.moqVariesBy && formData.moqVariesBy !== 'Not specified'
          ? formData.moqVariesBy
          : null,
      availability: formData.availability || 'Available',
    },
    processing: {
      processingDetails: String(formData.processingDetails || '').trim() || null,
      manufacturingDetails: String(formData.manufacturingDetails || '').trim() || null,
      packagingDetails: String(formData.packagingDetails || '').trim() || null,
    },
    specifications: (formData.specifications || []).filter(
      (s) => s.name?.trim() && s.value?.trim()
    ),
    otherAttributes: (formData.otherAttributes || []).filter(
      (a) => a.name?.trim() && a.value?.trim()
    ),
    certifications: uploadedCerts,
  };

  if (editId) {
    return apiRequest(`/api/v1/seller/products/${encodeURIComponent(editId)}`, {
      method: 'PUT',
      body: payload,
      token,
      sellerId,
    });
  }

  return apiRequest('/api/v1/seller/products', {
    method: 'POST',
    body: payload,
    token,
    sellerId,
  });
}

export async function toggleSellerProductStatus(productId, newStatus, token, sellerId) {
  return apiRequest(`/api/v1/seller/products/${encodeURIComponent(productId)}/status`, {
    method: 'PATCH',
    body: { status: newStatus },
    token,
    sellerId,
  });
}

export async function deleteSellerProduct(productId, token, sellerId) {
  return apiRequest(`/api/v1/seller/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
    token,
    sellerId,
  });
}

export async function updateSellerProfileOnBackend(updates, existingUser, token) {
  const sellerType = String(updates.sellerType || '').trim();
  const businessName = String(updates.businessName || '').trim();
  const onboardingDetails = updates.onboardingDetails || {};
  const complianceAnswers = updates.complianceAnswers || {};

  let derivedGstin =
    updates.gstin ||
    (String(updates.licenseType || '').toUpperCase().includes('GST')
      ? updates.licenseNumber
      : undefined);
  let derivedFssai =
    updates.fssaiNumber ||
    (String(updates.licenseType || '').toUpperCase().includes('FSSAI')
      ? updates.licenseNumber
      : undefined);

  for (const [k, v] of Object.entries(onboardingDetails)) {
    const kl = k.toLowerCase();
    if (!derivedGstin && kl.includes('gst') && String(v || '').trim() && !['yes', 'no'].includes(String(v).trim().toLowerCase())) {
      derivedGstin = String(v).trim();
    }
    if (!derivedFssai && (kl.includes('fssai') || kl.includes('fassi')) && String(v || '').trim() && !['yes', 'no'].includes(String(v).trim().toLowerCase())) {
      derivedFssai = String(v).trim();
    }
  }

  const payload = {
    sellerType,
    sellerTypes: Array.isArray(updates.unlockedCategories) && updates.unlockedCategories.length > 0
      ? updates.unlockedCategories
      : undefined,
    businessName,
    farmerFarmName: businessName,
    fpoName: businessName,
    organicFarmName: businessName,
    rawProviderName: businessName,
    ingProducerName: businessName,
    mfgSellerName: businessName,
    vaBrandName: businessName,
    otherSellerName: businessName,
    email: updates.email,
    mobile: String(updates.phone || '').replace(/\D/g, ''),
    district: updates.district || updates.city || 'Coimbatore',
    village: updates.city || '',
    farmAddress: updates.address || '',
    state: updates.state || 'Tamil Nadu',
    pinCode: updates.pinCode || '',
    farmerCrops: Array.isArray(updates.categories) ? updates.categories : [],
    otherActivity: updates.businessDetails || '',
    onboardingDetails,
    complianceAnswers,
    documents: Array.isArray(updates.documents) ? updates.documents : undefined,
    gstin: derivedGstin,
    fssaiNumber: derivedFssai,
  };

  const putRes = await apiRequest('/api/v1/seller/profile', {
    method: 'PUT',
    body: payload,
    token,
    sellerId: existingUser?.id,
  });

  if (putRes.success) return putRes;

  if (putRes.status === 404 || putRes.status === 405) {
    return apiRequest('/api/v1/onboarding/seller', {
      method: 'POST',
      body: payload,
      token,
      sellerId: existingUser?.id,
    });
  }

  return putRes;
}

export async function createSellerPlanOrder(planOrOpts = 'SELLER_ANNUAL', token) {
  const isObj = planOrOpts && typeof planOrOpts === 'object';
  const body = isObj
    ? {
        planId: planOrOpts.planId || 'SELLER_ANNUAL',
        role: planOrOpts.role || 'SELLER',
        categories: Array.isArray(planOrOpts.categories) ? planOrOpts.categories : [],
        mode: planOrOpts.mode || (planOrOpts.isUnlock ? 'unlock' : 'initial'),
        isUnlock: Boolean(planOrOpts.isUnlock || planOrOpts.mode === 'unlock'),
      }
    : { planId: planOrOpts || 'SELLER_ANNUAL' };

  return apiRequest('/api/v1/payments/create-order', {
    method: 'POST',
    body,
    token,
  });
}

export async function verifySellerPlanPayment(receipt, token) {
  return apiRequest('/api/v1/payments/verify', {
    method: 'POST',
    body: receipt,
    token,
  });
}

export async function fetchSellerPaymentHistory(token, user) {
  const res = await apiRequest('/api/v1/payments/history', { token });
  const rows = extractApiList(res, ['payments', 'history', 'items']);
  if (res.success && Array.isArray(rows)) {
    return rows.map((item, idx) => ({
      id: item.id || item.transactionId || `pay_${idx}`,
      paidAtRaw: item.paidAt || item.createdAt || null,
      date: item.paidAt
        ? new Date(item.paidAt).toLocaleDateString('en-IN')
        : item.createdAt
          ? new Date(item.createdAt).toLocaleDateString('en-IN')
          : 'Recent',
      amount: `₹${Math.round(Number(item.amountRupees ?? item.amount ?? 365))}`,
      paymentType: item.role ? `${item.role} subscription` : 'Seller subscription',
      status: ['CONFIRMED', 'CAPTURED', 'PAID', 'SUCCESS'].includes(String(item.status || '').toUpperCase())
        ? 'Success'
        : formatListingStatus(item.status || 'Success'),
      transactionId: item.transactionId || item.orderId || item.id,
      subscriptionDetails: `${item.planName || item.plan || 'Seller plan'} · Active`,
    }));
  }

  const latest = user?.latestPayment;
  if (latest?.razorpay_payment_id) {
    return [
      {
        id: latest.razorpay_payment_id,
        paidAtRaw: latest.paidAt || latest.createdAt || null,
        date: latest.paidAt ? new Date(latest.paidAt).toLocaleDateString('en-IN') : 'Today',
        amount: `₹${user?.sellerData?.totalAmount || 365}`,
        paymentType: 'Seller subscription',
        status: 'Success',
        transactionId: latest.razorpay_payment_id,
        subscriptionDetails: 'Seller plan · 1 year · Active',
      },
    ];
  }

  return [];
}

export function normalizeSellerEnquiry(e, idx = 0) {
  const rawStatus = String(e?.status || 'New').trim().toUpperCase();
  const normalizedStatus = ['NEW', 'OPEN', 'PENDING', 'UNREAD'].includes(rawStatus)
    ? 'New'
    : ['REPLIED', 'RESPONDED', 'ANSWERED'].includes(rawStatus)
      ? 'Replied'
      : formatListingStatus(e?.status || 'New');

  return {
    id: e?.id || `enq-${idx}`,
    buyerName: e?.buyerName || 'Buyer',
    buyerMobile: e?.buyerMobile || '',
    buyerType: e?.buyerType || 'Verified Buyer',
    productName: e?.productTitle || e?.productName || 'Produce Requirement',
    enquiryType: e?.enquiryType || 'Enquiry',
    status: normalizedStatus,
    message: e?.message || '',
    messages: Array.isArray(e?.messages) ? e.messages : [],
    quantityRequired: e?.quantity || e?.requestedQuantity || e?.quantityRequired || '',
    targetPrice: e?.targetPrice || '',
    intendedUse: e?.intendedUse || e?.deliveryLocation || '',
    createdAt: e?.createdAt || e?.updatedAt || null,
    timeAgo:
      e?.timeAgo ||
      (e?.createdAt ? new Date(e.createdAt).toLocaleDateString('en-IN') : 'Recent'),
    receivedDate: e?.createdAt
      ? new Date(e.createdAt).toLocaleDateString('en-IN')
      : 'Recent',
  };
}

export async function fetchSellerEnquiries(sellerId, token) {
  const path = sellerId
    ? `/api/v1/seller/enquiries?sellerId=${encodeURIComponent(sellerId)}`
    : '/api/v1/seller/enquiries';
  const res = await apiRequest(path, { token, sellerId });
  const list = extractApiList(res, ['enquiries', 'items']);
  if (res.success && Array.isArray(list)) {
    return list.map(normalizeSellerEnquiry);
  }
  return [];
}

export async function respondToSellerEnquiry(enquiryId, message, token, sellerId) {
  const cleanMsg = String(message || '').trim();
  const primary = await apiRequest(
    `/api/v1/enquiries/${encodeURIComponent(enquiryId)}/messages`,
    {
      method: 'POST',
      body: {
        message: cleanMsg,
        senderRole: 'SELLER',
      },
      token,
      sellerId,
    }
  );
  if (primary.success) return primary;

  return apiRequest(`/api/v1/enquiries/${encodeURIComponent(enquiryId)}/respond`, {
    method: 'POST',
    body: {
      message: cleanMsg,
      responseMessage: cleanMsg,
    },
    token,
    sellerId,
  });
}

export function normalizeSellerNotification(n, idx = 0) {
  return {
    id: n?.id || `notif-${idx}`,
    title: n?.title || 'Platform Alert',
    message: n?.message || '',
    category: n?.type || n?.category || 'Account',
    unread: n?.unread !== undefined ? Boolean(n.unread) : !Boolean(n?.read),
    createdAt: n?.createdAt || n?.updatedAt || null,
    time:
      n?.time ||
      (n?.createdAt ? new Date(n.createdAt).toLocaleDateString('en-IN') : 'Just now'),
  };
}

export async function fetchSellerNotifications(sellerId, token) {
  const res = await apiRequest('/api/v1/seller/notifications', { token, sellerId });
  const list = extractApiList(res, ['notifications', 'items']);
  if (res.success && Array.isArray(list)) {
    return list.map(normalizeSellerNotification);
  }
  return [];
}

// ============================================================
// Buyer Marketplace & Enquiries APIs (1:1 Parity with Website)
// ============================================================
export async function fetchMarketplaceProducts(filters = {}, token) {
  const params = [];
  if (filters.category && filters.category !== 'All') {
    params.push(`category=${encodeURIComponent(filters.category)}`);
  }
  if (filters.location && filters.location !== 'All' && filters.location !== 'All Locations') {
    params.push(`location=${encodeURIComponent(filters.location)}`);
  }
  if (filters.search && String(filters.search).trim()) {
    params.push(`search=${encodeURIComponent(String(filters.search).trim())}`);
  }
  const qs = params.length > 0 ? `?${params.join('&')}` : '';
  const res = await apiRequest(`/api/v1/marketplace/products${qs}`, { token });
  const list = Array.isArray(res.products)
    ? res.products
    : Array.isArray(res.data)
      ? res.data
      : Array.isArray(res.raw?.products)
        ? res.raw.products
        : [];
  return {
    success: Boolean(res.success),
    products: list,
    error: res.error || '',
  };
}

export async function fetchSellerUnlockedCategories(token, sellerId) {
  const res = await apiRequest('/api/v1/seller/unlocked-categories', { token, sellerId });
  const list = Array.isArray(res.data)
    ? res.data
    : Array.isArray(res.raw?.categories)
      ? res.raw.categories
      : Array.isArray(res.data?.categories)
        ? res.data.categories
        : [];
  return {
    success: Boolean(res.success),
    categories: list,
    error: res.error || '',
  };
}

export async function fetchMarketplaceProductById(productId, token) {
  const res = await apiRequest(`/api/v1/marketplace/products/${encodeURIComponent(productId)}`, {
    token,
  });
  return {
    success: Boolean(res.success),
    product: res.data?.product || res.raw?.product || res.data || null,
    error: res.error || '',
  };
}

export async function fetchBuyerAccess(token) {
  const res = await apiRequest('/api/v1/buyer/access', { token });
  return {
    success: Boolean(res.success),
    access: res.data || res.raw?.data || res.raw || null,
    error: res.error || '',
  };
}

export async function fetchBuyerSavedProducts(token) {
  const res = await apiRequest('/api/v1/buyer/saved', { token });
  const list = Array.isArray(res.data)
    ? res.data
    : Array.isArray(res.raw?.products)
      ? res.raw.products
      : Array.isArray(res.raw?.saved)
        ? res.raw.saved
        : [];
  return {
    success: Boolean(res.success),
    saved: list,
    error: res.error || '',
  };
}

export async function toggleBuyerSavedProduct(productId, token) {
  return apiRequest('/api/v1/buyer/saved/toggle', {
    method: 'POST',
    body: { productId },
    token,
  });
}

export async function fetchBuyerProfile(token) {
  const res = await apiRequest('/api/v1/buyer/profile', { token });
  return {
    success: Boolean(res.success),
    profile: res.data?.profile || res.data || res.raw?.profile || null,
    error: res.error || '',
  };
}

export async function updateBuyerProfile(payload, token) {
  return apiRequest('/api/v1/buyer/profile', {
    method: 'PUT',
    body: payload,
    token,
  });
}

export async function submitBuyerEnquiry(payload, token) {
  const normalized = {
    ...payload,
    productTitle: payload.productTitle || payload.productName || '',
    productCategory: payload.productCategory || payload.category || '',
    requestedQuantity: payload.requestedQuantity || payload.quantity || '',
    quantity: payload.quantity || payload.requestedQuantity || '',
  };
  return apiRequest('/api/v1/enquiries', {
    method: 'POST',
    body: normalized,
    token,
  });
}

export async function replyToEnquiryAsBuyer(enquiryId, message, token) {
  const cleanMsg = String(message || '').trim();
  const primary = await apiRequest(
    `/api/v1/enquiries/${encodeURIComponent(enquiryId)}/messages`,
    {
      method: 'POST',
      body: {
        message: cleanMsg,
        senderRole: 'BUYER',
      },
      token,
    }
  );
  if (primary.success) return primary;
  return apiRequest(`/api/v1/enquiries/${encodeURIComponent(enquiryId)}/respond`, {
    method: 'POST',
    body: {
      message: cleanMsg,
      responseMessage: cleanMsg,
      senderRole: 'BUYER',
    },
    token,
  });
}

export async function createBuyerTopupOrder(token) {
  return apiRequest('/api/v1/payments/create-order', {
    method: 'POST',
    body: { planId: 'BUYER_TOPUP_10' },
    token,
  });
}

export async function createBuyerMonthlyRenewalOrder(token) {
  return apiRequest('/api/v1/payments/create-order', {
    method: 'POST',
    body: { planId: 'BUYER_ANNUAL' },
    token,
  });
}

export async function fetchBuyerEnquiries(token) {
  const res = await apiRequest('/api/v1/buyer/enquiries', { token });
  const list = Array.isArray(res.data)
    ? res.data
    : Array.isArray(res.raw?.enquiries)
      ? res.raw.enquiries
      : [];
  return {
    success: Boolean(res.success),
    enquiries: list,
    error: res.error || '',
  };
}

export async function fetchProductReviews(productId, token) {
  const res = await apiRequest(`/api/v1/marketplace/products/${encodeURIComponent(productId)}/reviews`, { token });
  const raw = res.raw || res;
  return {
    success: Boolean(res.success),
    averageRating: Number(raw?.averageRating || 0),
    totalCount: Number(raw?.totalCount || 0),
    reviews: Array.isArray(raw?.reviews) ? raw.reviews : [],
    error: res.error || '',
  };
}

export async function submitProductReview(productId, { rating, comment }, token) {
  const res = await apiRequest(`/api/v1/marketplace/products/${encodeURIComponent(productId)}/reviews`, {
    method: 'POST',
    body: { rating, comment },
    token,
  });
  const raw = res.raw || res;
  return {
    success: Boolean(res.success),
    averageRating: Number(raw?.averageRating || 0),
    totalCount: Number(raw?.totalCount || 0),
    reviews: Array.isArray(raw?.reviews) ? raw.reviews : [],
    error: res.error || '',
  };
}

export async function markSellerNotificationsRead(token, sellerId) {
  return apiRequest('/api/v1/seller/notifications/read-all', {
    method: 'POST',
    body: {},
    token,
    sellerId,
  });
}

const PIPELINE_LIST = [
  { label: 'Draft' },
  { label: 'Submitted' },
  { label: 'Under Review' },
  { label: 'Approved' },
  { label: 'Published' },
  { label: 'Rejected' },
  { label: 'Inactive' },
  { label: 'Expired / Unavailable' },
];

export function buildPipelineStages(products = []) {
  const counts = {};
  for (const row of PIPELINE_LIST) counts[row.label] = 0;
  for (const p of products) {
    const key = p.listingStatus || 'Draft';
    counts[key] = (counts[key] || 0) + 1;
  }

  const total = products.length;
  const pct = (count) => (total > 0 ? `${Math.round((count / total) * 100)}%` : '0%');

  const draftCount = counts.Draft || 0;
  const reviewCount = (counts.Submitted || 0) + (counts['Under Review'] || 0);
  const liveCount = (counts.Approved || 0) + (counts.Published || 0);
  const inactiveCount =
    (counts.Inactive || 0) +
    (counts.Rejected || 0) +
    (counts['Expired / Unavailable'] || 0);

  return {
    publishedCount: counts.Published || 0,
    liveCount,
    stages: [
      {
        key: 'Draft',
        num: '01',
        label: 'Draft',
        dotColor: '#6B7280',
        filterStatus: 'Draft',
        count: draftCount,
        pctLabel: pct(draftCount),
        tone: 'default',
      },
      {
        key: 'In Review',
        num: '02',
        label: 'In Review',
        dotColor: '#D97706',
        filterStatus: 'In Review',
        count: reviewCount,
        pctLabel: pct(reviewCount),
        tone: 'warning',
      },
      {
        key: 'Approved',
        num: '03',
        label: 'Approved & Live',
        dotColor: '#16A34A',
        filterStatus: 'Approved & Live',
        count: liveCount,
        pctLabel: pct(liveCount),
        tone: 'lime',
      },
      {
        key: 'Inactive',
        num: '04',
        label: 'Inactive',
        dotColor: '#DC2626',
        filterStatus: 'Inactive / Issues',
        count: inactiveCount,
        pctLabel: pct(inactiveCount),
        tone: 'danger',
      },
    ],
  };
}

