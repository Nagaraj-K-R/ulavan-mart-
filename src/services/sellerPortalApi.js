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

async function apiRequest(path, { method = 'GET', body, token, sellerId, timeoutMs = 15000 } = {}) {
  const url = `${getBaseUrl()}${path}`;
  const isGet = String(method || 'GET').toUpperCase() === 'GET';

  const execOnce = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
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
  };

  let result = await execOnce();
  const isTransient =
    !result.success &&
    (result.status === 0 ||
      result.status >= 502 ||
      (isGet && result.status >= 500) ||
      (result.status === 500 && /failed query:\s*select/i.test(String(result.error || ''))));

  if (isTransient) {
    await new Promise((r) => setTimeout(r, 350));
    result = await execOnce();
  }
  return result;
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
    district: dashProfile.district || sessionSellerData.district || '',
    state: dashProfile.state || sessionSellerData.state || '',
    pinCode: dashProfile.pinCode || sessionSellerData.pinCode || '',
    onboardingDetails:
      dashProfile.onboardingDetails ||
      sessionSellerData.onboardingDetails ||
      {},
    gstin: dashProfile.gstin || sessionSellerData.gstin || '',
    fssaiNumber: dashProfile.fssaiNumber || sessionSellerData.fssaiNumber || '',
    documents: (() => {
      return mergeDocumentCollections(
        ...extractAllDocSources(dashProfile, dashboardData, user)
      );
    })(),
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
    showPhoneToBuyers:
      user?.showPhoneToBuyers !== undefined
        ? Boolean(user.showPhoneToBuyers)
        : dashProfile?.showPhoneToBuyers !== undefined
          ? Boolean(dashProfile.showPhoneToBuyers)
          : true,
    emailVerified: user?.isVerified !== false,
    mobileVerified: Boolean(user?.mobileVerified),
    phoneVerified: Boolean(
      user?.phoneVerified ||
        user?.mobileVerified ||
        dashProfile?.phoneVerified ||
        dashSeller?.phoneVerified ||
        sessionSellerData?.phoneVerified
    ),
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

export function resolveDocumentUri(rawUri) {
  const clean = String(rawUri || '').trim();
  if (!clean) return '';
  if (/^(https?:|file:|content:|data:|blob:)/i.test(clean)) return clean;
  if (clean.startsWith('/')) return `${getBaseUrl()}${clean}`;
  if (/^(uploads|documents|media|files|storage)\//i.test(clean)) {
    return `${getBaseUrl()}/${clean}`;
  }
  return clean;
}

export function normalizeDocumentRecord(item, entryKey = '') {
  if (!item) return null;
  const keyStr = String(entryKey || '').trim();

  if (typeof item === 'string') {
    const clean = item.trim();
    if (!clean) return null;
    const isUrlOrPath = /^(https?:|file:|content:|data:|blob:|\/)/i.test(clean);
    const resolved = isUrlOrPath ? resolveDocumentUri(clean) : '';
    return {
      documentId: isUrlOrPath ? '' : clean,
      url: resolved,
      uri: resolved,
      fileName: keyStr || (isUrlOrPath ? clean.split('/').pop() : 'Uploaded document') || clean,
      documentType: keyStr ? keyStr.toUpperCase() : '',
      title: keyStr || '',
      mimeType: /\.pdf(\?|$)/i.test(clean) ? 'application/pdf' : '',
      fileSize: 0,
    };
  }

  if (typeof item !== 'object') return null;
  const src =
    item.document && typeof item.document === 'object'
      ? { ...item.document, ...item }
      : item;

  const documentId = String(
    src.documentId || src.docId || src.id || src._id || ''
  ).trim();
  const rawRemote =
    src.url ||
    src.fileUrl ||
    src.downloadUrl ||
    src.documentUrl ||
    src.filePath ||
    src.path ||
    '';
  const rawLocal = src.uri || '';
  const url = resolveDocumentUri(rawRemote || rawLocal);
  const uri = resolveDocumentUri(rawLocal || rawRemote);
  const title = String(src.title || src.label || src.name || keyStr || '').trim();
  const fileName = String(
    src.fileName ||
      src.originalName ||
      src.file_name ||
      src.name ||
      src.title ||
      keyStr ||
      src.documentType ||
      'Uploaded document'
  ).trim();
  const documentType = String(
    src.documentType || src.type || src.code || src.docType || keyStr || ''
  )
    .trim()
    .toUpperCase();
  const mimeType = String(
    src.mimeType || src.mimetype || src.contentType || ''
  ).trim();
  const fileSize = Number(src.fileSize || src.size || 0) || 0;

  if (!documentId && !url && !uri) return null;

  return {
    documentId: documentId || url || uri,
    url,
    uri,
    fileName,
    documentType,
    title: title || fileName,
    mimeType,
    fileSize,
  };
}

export function extractDocSourcesFromObj(obj) {
  if (!obj || typeof obj !== 'object') return [];
  return [
    obj.documents,
    obj.verificationDocuments,
    obj.uploadedDocuments,
    obj.kycDocuments,
    obj.files,
    obj.documentIds,
    obj.onboardingDetails?.verificationDocuments,
    obj.onboardingDetails?.documents,
    obj.onboardingDetails?.files,
    obj.sellerProfile?.documents,
    obj.sellerData?.documents,
    obj.sellerData?.verificationDocuments,
    obj.sellerData?.files,
    obj.application?.documents,
    obj.application?.profile?.documents,
    obj.onboarding?.documents,
    obj.verification?.documents,
    ...(Array.isArray(obj.applications)
      ? obj.applications.map((a) => a?.documents).filter(Boolean)
      : []),
  ].filter(Boolean);
}

function extractAllDocSources(dashProfile, dashboardData, user) {
  return [
    ...extractDocSourcesFromObj(dashProfile),
    ...extractDocSourcesFromObj(dashboardData),
    ...extractDocSourcesFromObj(dashboardData?.seller),
    ...extractDocSourcesFromObj(dashboardData?.rawProfile),
    ...extractDocSourcesFromObj(user),
  ];
}

export function normalizeDocumentCollection(rawDocs) {
  if (!rawDocs) return [];
  let parsed = rawDocs;
  if (typeof parsed === 'string') {
    const trimmed = parsed.trim();
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        parsed = rawDocs;
      }
    }
  }
  const entries = Array.isArray(parsed)
    ? parsed.map((item) => [null, item])
    : parsed && typeof parsed === 'object'
      ? Object.entries(parsed)
      : typeof parsed === 'string' && parsed.trim()
        ? [[null, parsed.trim()]]
        : [];
  const out = [];
  for (const [k, v] of entries) {
    const rec = normalizeDocumentRecord(v, k);
    if (rec) out.push(rec);
  }
  return out;
}

function mergeDocRecordPair(a, b) {
  if (!a) return b;
  if (!b) return a;
  const preferHttp = (u1, u2) =>
    (u1 && /^https?:/i.test(u1) ? u1 : '') ||
    (u2 && /^https?:/i.test(u2) ? u2 : '') ||
    u1 ||
    u2 ||
    '';
  const isGenericName = (n) =>
    !n ||
    n === 'Uploaded document' ||
    n === a.documentId ||
    n === b.documentId;
  return {
    documentId: a.documentId || b.documentId || '',
    url: preferHttp(a.url, b.url),
    uri: a.uri || b.uri || preferHttp(a.url, b.url),
    fileName: (!isGenericName(b.fileName) ? b.fileName : !isGenericName(a.fileName) ? a.fileName : b.fileName || a.fileName),
    documentType: a.documentType || b.documentType || '',
    title: (!isGenericName(b.title) ? b.title : !isGenericName(a.title) ? a.title : b.title || a.title),
    mimeType: a.mimeType || b.mimeType || '',
    fileSize: a.fileSize || b.fileSize || 0,
  };
}

export function mergeDocumentCollections(...sources) {
  const byKey = new Map();
  for (const src of sources) {
    for (const rec of normalizeDocumentCollection(src)) {
      const idNorm =
        rec.documentId && !/^(https?:|file:|content:|data:|blob:|\/)/i.test(rec.documentId)
          ? `id:${rec.documentId.toLowerCase()}`
          : '';
      const typeNorm = rec.documentType ? `type:${rec.documentType.toLowerCase()}` : '';
      const urlNorm = rec.url ? `url:${rec.url.toLowerCase()}` : '';
      let existingKey = null;
      for (const candidate of [idNorm, urlNorm, typeNorm]) {
        if (!candidate) continue;
        for (const [mapKey, mapVal] of byKey.entries()) {
          if (
            (idNorm && mapVal.documentId && `id:${mapVal.documentId.toLowerCase()}` === idNorm) ||
            (urlNorm && mapVal.url && `url:${mapVal.url.toLowerCase()}` === urlNorm) ||
            (typeNorm &&
              mapVal.documentType &&
              `type:${mapVal.documentType.toLowerCase()}` === typeNorm &&
              (!idNorm || !mapVal.documentId || mapVal.documentId === rec.documentId))
          ) {
            existingKey = mapKey;
            break;
          }
        }
        if (existingKey) break;
      }
      const key = existingKey || idNorm || urlNorm || typeNorm || `idx:${byKey.size}`;
      byKey.set(key, mergeDocRecordPair(byKey.get(key), rec));
    }
  }
  return Array.from(byKey.values());
}

const DOC_ALIAS_GROUPS = [
  { canonical: 'LAND_PROOF', tokens: ['land', 'patta', 'chitta', 'ownership', 'adhangal'] },
  { canonical: 'GST_CERTIFICATE', tokens: ['gst', 'gstin', 'reg06', 'reg 06'] },
  { canonical: 'FSSAI_LICENSE', tokens: ['fssai', 'fassi', 'food safety'] },
  { canonical: 'ORGANIC_CERTIFICATE', tokens: ['organic', 'npop', 'pgs'] },
  { canonical: 'FPO_CERTIFICATE', tokens: ['fpo', 'board authorization', 'incorporation'] },
  { canonical: 'ID_PROOF', tokens: ['id_proof', 'id proof', 'pan card', 'aadhaar', 'identity'] },
];

function cleanDocMatchText(val) {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');
}

function resolveCanonicalDocGroup(text) {
  const norm = cleanDocMatchText(text);
  if (!norm) return '';
  for (const grp of DOC_ALIAS_GROUPS) {
    if (grp.canonical.toLowerCase().replace(/_/g, ' ') === norm) return grp.canonical;
    if (grp.tokens.some((tok) => norm.includes(tok))) return grp.canonical;
  }
  return '';
}

export function matchUploadedDocForRequirement(reqCode, reqTitle, docsList = []) {
  const normCode = cleanDocMatchText(reqCode);
  const normTitle = cleanDocMatchText(reqTitle);
  const reqGroup = resolveCanonicalDocGroup(`${reqCode || ''} ${reqTitle || ''}`);

  for (const rec of docsList) {
    const recType = cleanDocMatchText(rec.documentType);
    const recTitle = cleanDocMatchText(rec.title);
    const recFile = cleanDocMatchText(rec.fileName);
    if (normCode && recType && recType === normCode) return rec;
    if (normTitle && (recTitle === normTitle || recType === normTitle)) return rec;
    if (reqGroup) {
      const recGroup = resolveCanonicalDocGroup(`${rec.documentType || ''} ${rec.title || ''} ${rec.fileName || ''}`);
      if (recGroup && recGroup === reqGroup) return rec;
    }
    if (normTitle && recFile && recFile.includes(normTitle)) return rec;
  }
  return null;
}

function getSellerDocsStorageKeys(userOrProfile) {
  const candidates = [
    userOrProfile?.id,
    userOrProfile?.userId,
    userOrProfile?.sellerId,
    userOrProfile?.email,
  ]
    .map((v) => String(v || '').trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set(candidates)).map((k) => `${SELLER_DOCS_CACHE_PREFIX}${k}`);
}

export async function saveSellerUploadedDocsCache() {
  // Intentionally disabled: PostgreSQL is the single source of truth for verification documents.
  return;
}

export async function loadSellerUploadedDocsCache() {
  // Intentionally disabled: always hydrate seller documents directly from backend APIs.
  return [];
}

export async function fetchDocumentRecordById(documentId, token) {
  const cleanId = String(documentId || '').trim();
  if (!cleanId || /^(https?:|file:|content:|data:|blob:|DOC_)/i.test(cleanId)) {
    return null;
  }
  const activeToken = token || getSessionCache()?.token || '';
  const encoded = encodeURIComponent(cleanId);
  const candidateUrls = [
    `${getBaseUrl()}/api/v1/documents/${encoded}`,
    `${getBaseUrl()}/api/v1/documents/${encoded}/file`,
    `${getBaseUrl()}/api/v1/documents/${encoded}/download`,
    `${getBaseUrl()}/api/v1/documents/view/${encoded}`,
    `${getBaseUrl()}/api/documents/${encoded}`,
  ];
  for (const url of candidateUrls) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
          Accept: 'application/json, image/*, application/pdf',
        },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const ct = String(res.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('application/json')) {
        const json = await res.json().catch(() => null);
        const raw = json?.data || json?.document || json?.file || json;
        if (raw && typeof raw === 'object') {
          const norm = normalizeDocumentRecord({ documentId: cleanId, ...raw });
          if (norm) return norm;
        }
        return normalizeDocumentRecord({ documentId: cleanId, url });
      }
      if (ct.startsWith('image/') || ct.includes('pdf') || ct.includes('octet-stream')) {
        return {
          documentId: cleanId,
          url,
          uri: url,
          fileName: ct.includes('pdf') ? `document_${cleanId}.pdf` : `document_${cleanId}.jpg`,
          documentType: '',
          title: '',
          mimeType: ct,
          fileSize: 0,
        };
      }
    } catch {
      clearTimeout(timer);
    }
  }
  return null;
}

async function fetchFirstNonEmptyDocsEndpoint(paths, opts, extractArray) {
  let firstSuccess = null;
  for (const p of paths) {
    const res = await apiRequest(p, opts);
    if (res.success && res.data) {
      if (!firstSuccess) firstSuccess = res;
      const items = extractArray(res.data);
      if (items.length > 0) return res;
    }
  }
  return firstSuccess;
}

function extractDocsArrayFromRes(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  return data.documents || data.files || data.items || [];
}

function extractAppsArrayFromRes(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.applications)) return data.applications;
  if (Array.isArray(data.items)) return data.items;
  if (data.application) return [data.application];
  return [data];
}

export async function fetchLatestSellerDocs(
  token,
  user,
  { sellerProfileObj = null, baseDash = null, liveUser = null, preloadedCache = null } = {}
) {
  const sellerId = user?.id || user?.userId;
  const cachedDocs = preloadedCache !== null ? preloadedCache : await loadSellerUploadedDocsCache(user);

  let extraDocsRes = null;
  let extraAppsRes = null;
  let fallbackProfileObj = sellerProfileObj;
  if (token) {
    const docPaths = [
      '/api/v1/documents',
      '/api/v1/documents/my',
      '/api/v1/documents/seller',
      '/api/v1/seller/documents',
      '/api/v1/onboarding/documents',
      ...(sellerId
        ? [
            `/api/v1/documents?sellerId=${encodeURIComponent(sellerId)}`,
            `/api/v1/documents?userId=${encodeURIComponent(sellerId)}`,
          ]
        : []),
    ];
    const appPaths = [
      '/api/v1/applications/my',
      '/api/v1/applications/me',
      '/api/v1/applications',
      '/api/v1/onboarding/application',
      '/api/v1/applications/status',
      '/api/v1/onboarding/draft',
      ...(sellerId ? [`/api/v1/applications?sellerId=${encodeURIComponent(sellerId)}`] : []),
    ];
    const tasks = [
      fetchFirstNonEmptyDocsEndpoint(
        docPaths,
        { token, sellerId, timeoutMs: 4500 },
        extractDocsArrayFromRes
      ),
      fetchFirstNonEmptyDocsEndpoint(
        appPaths,
        { token, sellerId, timeoutMs: 4500 },
        (d) =>
          extractAppsArrayFromRes(d).filter((a) =>
            extractDocSourcesFromObj(a).some((s) => normalizeDocumentCollection(s).length > 0)
          )
      ),
    ];
    if (!fallbackProfileObj) {
      tasks.push(
        apiRequest('/api/v1/seller/profile', { token, sellerId, timeoutMs: 5000 })
      );
    }
    const [docsRes, appsRes, profRes] = await Promise.all(tasks);
    extraDocsRes = docsRes;
    extraAppsRes = appsRes;
    if (!fallbackProfileObj && profRes?.success && profRes.data) {
      fallbackProfileObj = profRes.data.profile || profRes.data;
    }
  }

  const extraDocItems = extractDocsArrayFromRes(extraDocsRes?.data);
  const appsList = extractAppsArrayFromRes(extraAppsRes?.data);
  const sellerAppDocs = appsList
    .filter((a) => !a?.role || String(a.role).toUpperCase() === 'SELLER')
    .flatMap((a) =>
      extractDocSourcesFromObj(a).flatMap((src) => normalizeDocumentCollection(src))
    );

  let mergedDocs = mergeDocumentCollections(
    ...extractAllDocSources(fallbackProfileObj, baseDash, liveUser),
    ...extractDocSourcesFromObj(user),
    extraDocItems,
    sellerAppDocs,
    cachedDocs
  );

  const needsLookup = mergedDocs.filter(
    (d) =>
      d.documentId &&
      !/^DOC_/i.test(d.documentId) &&
      (!d.url || !d.documentType || !d.fileName || d.fileName === 'Uploaded document')
  );
  if (token && needsLookup.length > 0) {
    const resolvedById = await Promise.all(
      needsLookup.slice(0, 8).map((d) => fetchDocumentRecordById(d.documentId, token))
    );
    mergedDocs = mergeDocumentCollections(mergedDocs, resolvedById.filter(Boolean));
  }

  if (mergedDocs.length > 0) {
    saveSellerUploadedDocsCache(mergedDocs, liveUser || user).catch(() => {});
  }
  return mergedDocs;
}

export async function fetchSellerDashboard(token, user) {
  const sellerId = user?.id || user?.userId;
  const tzOffset = new Date().getTimezoneOffset();
  const [liveUserRes, dashRes, sellerProfileRes, cachedDocs] = await Promise.all([
    token ? fetchLiveUser(token) : Promise.resolve(null),
    apiRequest(`/api/v1/seller/dashboard?range=7D&tzOffset=${encodeURIComponent(tzOffset)}`, {
      token,
      sellerId,
    }),
    token
      ? apiRequest('/api/v1/seller/profile', { token, sellerId, timeoutMs: 6500 })
      : Promise.resolve(null),
    loadSellerUploadedDocsCache(user),
  ]);

  const liveUser = liveUserRes?.success ? liveUserRes.data : null;
  const baseDash = dashRes?.success && dashRes.data ? dashRes.data : null;
  const sellerProfileObj =
    sellerProfileRes?.success && sellerProfileRes.data
      ? sellerProfileRes.data.profile || sellerProfileRes.data
      : null;

  const mergedDocs = await fetchLatestSellerDocs(token, user, {
    sellerProfileObj,
    baseDash,
    liveUser,
    preloadedCache: cachedDocs,
  });

  const enrichedDashboard =
    baseDash || sellerProfileObj || mergedDocs.length > 0
      ? {
          ...(baseDash || {}),
          profile: {
            ...(sellerProfileObj || {}),
            ...(baseDash?.profile || {}),
            ...(mergedDocs.length > 0 ? { documents: mergedDocs } : {}),
          },
        }
      : null;

  return {
    liveUser,
    dashboard: enrichedDashboard,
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

export async function fetchLiveMembershipPlans(token) {
  const res = await apiRequest('/api/v1/payments/plans', { token });
  const plans = res?.raw?.plans || res?.data?.plans || (Array.isArray(res?.data) ? res.data : []);
  const list = Array.isArray(plans) ? plans : [];
  const sellerPlan = list.find((p) => String(p.id || p.planId || '').toUpperCase().includes('SELLER'));
  const buyerAnnualPlan = list.find(
    (p) =>
      String(p.id || p.planId || '').toUpperCase() === 'BUYER_ANNUAL' ||
      String(p.id || p.planId || '').toUpperCase().includes('BUYER_ANNUAL')
  );
  const buyerTopupPlan = list.find(
    (p) =>
      String(p.id || p.planId || '').toUpperCase() === 'BUYER_TOPUP_10' ||
      String(p.id || p.planId || '').toUpperCase().includes('TOPUP')
  );

  const extractRupees = (plan, fallback) => {
    if (!plan) return fallback;
    if (plan.amountRupees !== undefined && Number(plan.amountRupees) > 0) {
      return Number(plan.amountRupees);
    }
    if (plan.price !== undefined && Number(plan.price) > 0) {
      return Number(plan.price);
    }
    if (plan.priceInPaise !== undefined && Number(plan.priceInPaise) > 0) {
      return Math.round(Number(plan.priceInPaise) / 100);
    }
    if (plan.amountPaise !== undefined && Number(plan.amountPaise) > 0) {
      return Math.round(Number(plan.amountPaise) / 100);
    }
    return fallback;
  };

  const extractSlots = (plan, fallback) => {
    const val = Number(plan?.sellerSlots);
    return Number.isFinite(val) && val >= 1 ? Math.round(val) : fallback;
  };

  return {
    success: Boolean(res?.success),
    plans: list,
    sellerAnnual: extractRupees(sellerPlan, 365),
    buyerAnnual: extractRupees(buyerAnnualPlan, 365),
    buyerTopup10: extractRupees(buyerTopupPlan, 10),
    buyerAnnualSlots: extractSlots(buyerAnnualPlan, 10),
    buyerTopupSlots: extractSlots(buyerTopupPlan, 10),
    sellerPlan: sellerPlan || null,
    buyerAnnualPlan: buyerAnnualPlan || null,
    buyerTopupPlan: buyerTopupPlan || null,
  };
}

export function normalizeSellerProduct(p) {
  const primaryImg = p.images?.find((img) => img.isPrimary) || p.images?.[0];
  const originStr =
    p.originLocation?.placeOfOrigin ||
    p.originLocation?.productionLocation ||
    'India';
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
    price: Number(p.price ?? 0) || 0,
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
    views: Number(p.viewsCount ?? p.views_count ?? p.views ?? p.viewCount ?? 0) || 0,
    viewsCount: Number(p.viewsCount ?? p.views_count ?? p.views ?? p.viewCount ?? 0) || 0,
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

  const attemptUpload = () => {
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
            status: xhr.status,
            error: json?.message || json?.error || `Upload failed (${xhr.status})`,
          });
        }
      };

      xhr.onerror = () => {
        resolve({ success: false, status: 0, error: 'Network error while uploading file.' });
      };

      xhr.ontimeout = () => {
        resolve({ success: false, status: 0, error: 'File upload timed out.' });
      };

      xhr.send(formData);
    });
  };

  let res = await attemptUpload();
  if (!res.success && (res.status === 0 || res.status >= 500)) {
    await new Promise((r) => setTimeout(r, 500));
    res = await attemptUpload();
  }
  return res;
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
      priceAmount: formData.priceAmount ? Number(formData.priceAmount) : undefined,
      price:
        formData.priceAmount && Number(formData.priceAmount) > 0
          ? `₹${Number(formData.priceAmount).toLocaleString('en-IN')} / ${formData.moqUnit || 'kg'}`
          : undefined,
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

export async function sendSellerPhoneOtp(phone, token) {
  const digits = String(phone || '').replace(/\D/g, '').slice(-10);
  if (digits.length < 10) {
    return { success: false, error: 'Please enter a valid 10-digit mobile number.' };
  }
  const res = await apiRequest('/api/v1/seller/mobile/send-otp', {
    method: 'POST',
    body: { phone: digits },
    token,
  });
  if (!res?.success) {
    return {
      success: false,
      error: res?.error || res?.raw?.message || 'Failed to send OTP. Please try again.',
      raw: res?.raw,
    };
  }
  return {
    success: true,
    message:
      res?.data?.message ||
      res?.raw?.message ||
      `Verification code sent to +91 ${digits}. Enter OTP to verify.`,
  };
}

export async function verifySellerPhoneOtp(phone, otp, token) {
  const digits = String(phone || '').replace(/\D/g, '').slice(-10);
  const code = String(otp || '').replace(/\D/g, '').trim();
  if (digits.length < 10) {
    return { success: false, error: 'Please enter a valid 10-digit mobile number.' };
  }
  if (code.length !== 6) {
    return { success: false, error: 'Please enter the 6-digit verification code.' };
  }
  const res = await apiRequest('/api/v1/seller/mobile/verify-otp', {
    method: 'POST',
    body: { phone: digits, otp: code },
    token,
  });
  if (!res?.success) {
    return {
      success: false,
      error: res?.error || res?.raw?.message || 'Invalid or expired OTP. Please try again.',
      raw: res?.raw,
    };
  }
  return {
    success: true,
    phone: digits,
    backendSynced: true,
  };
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

  const rawMobileDigits = String(updates.phone ?? updates.mobile ?? '').replace(/\D/g, '');
  const cleanMobile10 =
    rawMobileDigits.length === 12 && rawMobileDigits.startsWith('91')
      ? rawMobileDigits.slice(2)
      : rawMobileDigits.length >= 10
        ? rawMobileDigits.slice(-10)
        : rawMobileDigits;
  const cleanOwnerName = String(updates.name ?? updates.ownerName ?? '').trim();

  const payload = {
    ...(cleanOwnerName ? { name: cleanOwnerName } : {}),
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
    ...(cleanMobile10 ? { mobile: cleanMobile10 } : {}),
    district: updates.district || updates.city || '',
    village: updates.city || '',
    farmAddress: updates.address || '',
    state: updates.state || '',
    pinCode: updates.pinCode || '',
    farmerCrops: Array.isArray(updates.categories) ? updates.categories : [],
    otherActivity: updates.businessDetails || '',
    onboardingDetails,
    complianceAnswers,
    documents: Array.isArray(updates.documents) ? updates.documents : undefined,
    gstin: derivedGstin,
    fssaiNumber: derivedFssai,
    useAsBuyerToo: updates.useAsBuyerToo,
    showPhoneToBuyers: updates.showPhoneToBuyers,
    notificationChannels: updates.notificationChannels,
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
        ...(planOrOpts.unlockRequestId ? { unlockRequestId: planOrOpts.unlockRequestId } : {}),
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
    buyerEmail: e?.buyerEmail || '',
    buyerLocation: e?.buyerLocation || e?.deliveryLocation || 'India',
    buyerType: e?.buyerType || 'Verified Buyer',
    productId: e?.productId || '',
    productName: e?.productTitle || e?.productName || 'Produce Requirement',
    productImage: e?.productImage || '',
    enquiryType: e?.enquiryType || e?.productCategory || 'Enquiry',
    status: normalizedStatus,
    message: e?.message || '',
    messages: Array.isArray(e?.messages) ? e.messages : [],
    quantityRequired: e?.quantity || e?.requestedQuantity || e?.quantityRequired || '',
    intendedUse: e?.intendedUse || e?.deliveryLocation || '',
    reviewAccessGranted: hasReviewAccessFromEnquiry(e),
    buyerOnline: Boolean(e?.buyerOnline),
    sellerOnline: Boolean(e?.sellerOnline),
    buyerLastSeenAt: e?.buyerLastSeenAt || null,
    sellerLastSeenAt: e?.sellerLastSeenAt || null,
    createdAt: e?.createdAt || e?.updatedAt || null,
    updatedAt: e?.updatedAt || e?.createdAt || null,
    timeAgo:
      e?.timeAgo ||
      (e?.createdAt ? new Date(e.createdAt).toLocaleDateString('en-IN') : 'Recent'),
    receivedDate: e?.createdAt
      ? new Date(e.createdAt).toLocaleDateString('en-IN')
      : 'Recent',
  };
}

export async function grantBuyerReviewAccess(enquiryId, allowReview = true, token, sellerId) {
  return apiRequest(`/api/v1/enquiries/${encodeURIComponent(enquiryId)}/review-access`, {
    method: 'PATCH',
    body: { allowReview: Boolean(allowReview) },
    token,
    sellerId,
  });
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

export async function editEnquiryMessage(enquiryId, messageId, message, token, sellerId) {
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) {
    return { success: false, error: 'Message cannot be empty.' };
  }
  return apiRequest(
    `/api/v1/enquiries/${encodeURIComponent(enquiryId)}/messages/${encodeURIComponent(messageId)}`,
    {
      method: 'PATCH',
      body: { message: cleanMsg },
      token,
      sellerId,
    }
  );
}

export async function deleteEnquiryMessage(enquiryId, messageId, token, sellerId) {
  return apiRequest(
    `/api/v1/enquiries/${encodeURIComponent(enquiryId)}/messages/${encodeURIComponent(messageId)}`,
    {
      method: 'DELETE',
      token,
      sellerId,
    }
  );
}

export async function reactToEnquiryMessage(enquiryId, messageId, emoji, token, sellerId) {
  return apiRequest(
    `/api/v1/enquiries/${encodeURIComponent(enquiryId)}/messages/${encodeURIComponent(messageId)}/react`,
    {
      method: 'POST',
      body: { emoji },
      token,
      sellerId,
    }
  );
}

// ============================================================
// Seller Category Unlock & "Other" Request APIs (DB-backed)
// ============================================================
export async function fetchSellerCategoryUnlockRequests(token, sellerId) {
  const res = await apiRequest('/api/v1/seller/category-unlock/requests', { token, sellerId });
  const list = Array.isArray(res.data)
    ? res.data
    : Array.isArray(res.raw?.data)
      ? res.raw.data
      : [];
  return {
    success: Boolean(res.success),
    requests: list,
    error: res.error || '',
  };
}

export async function createSellerCategoryUnlockRequest(payload, token, sellerId) {
  return apiRequest('/api/v1/seller/category-unlock/request', {
    method: 'POST',
    body: payload,
    token,
    sellerId,
  });
}

export async function submitSellerCategoryUnlockDetails(requestId, payload, token, sellerId) {
  return apiRequest(
    `/api/v1/seller/category-unlock/${encodeURIComponent(requestId)}/submit`,
    {
      method: 'POST',
      body: payload,
      token,
      sellerId,
    }
  );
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

export async function unlockBuyerSellerAccess({ sellerId, productId } = {}, token) {
  return apiRequest('/api/v1/buyer/sellers/unlock', {
    method: 'POST',
    body: { sellerId, productId },
    token,
  });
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

export async function submitProductReview(productId, { rating, comment, images = [] }, token) {
  const cleanImages = Array.isArray(images) ? images.filter(Boolean) : [];
  const res = await apiRequest(`/api/v1/marketplace/products/${encodeURIComponent(productId)}/reviews`, {
    method: 'POST',
    body: {
      rating,
      comment,
      images: cleanImages,
      imageUrl: cleanImages[0] || undefined,
    },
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

export async function uploadReviewImage(asset, token) {
  if (!asset?.uri) {
    return { success: false, error: 'No image selected.' };
  }
  const cache = getSessionCache();
  const authToken = token || cache?.token || '';
  const formData = new FormData();
  const fileName = asset.name || asset.fileName || `review-${Date.now()}.jpg`;
  const mimeType = asset.mimeType || asset.type || 'image/jpeg';

  if (Platform.OS === 'web' && asset.file) {
    formData.append('file', asset.file);
  } else {
    formData.append('file', {
      uri: asset.uri,
      name: fileName,
      type: mimeType,
    });
  }

  try {
    const headers = { Accept: 'application/json' };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const res = await fetch(`${getBaseUrl()}/api/v1/marketplace/products/reviews/upload-image`, {
      method: 'POST',
      headers,
      body: formData,
    });
    const json = await res.json().catch(() => null);
    const url = json?.data?.url || json?.url;
    if (res.ok && json?.success && url) {
      return { success: true, url };
    }
    return { success: false, error: json?.message || json?.error || 'Failed to upload review image.' };
  } catch (err) {
    return { success: false, error: err?.message || 'Failed to upload review image.' };
  }
}

export async function fetchHeroBanners(token) {
  const webBase = getWebBaseUrl();
  const fetchWebHeroUiConfig = async () => {
    if (!webBase || typeof fetch !== 'function') return null;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;
    try {
      const r = await fetch(`${webBase}/api/hero-ui-config`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        },
        signal: controller ? controller.signal : undefined,
      });
      if (!r.ok) return null;
      const j = await r.json().catch(() => null);
      return j?.success && j?.config ? j.config : null;
    } catch {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  const [res, webUiConfig] = await Promise.all([
    apiRequest('/api/v1/hero-banners', { token }),
    fetchWebHeroUiConfig(),
  ]);

  const raw = res.raw || res.data || {};
  const banners = Array.isArray(raw?.banners)
    ? raw.banners
    : Array.isArray(res.data?.banners)
      ? res.data.banners
      : [];
  const defaultSlides = raw?.defaultSlides || res.data?.defaultSlides || {};
  const baseTheme = raw?.pageTheme || res.data?.pageTheme || {};
  const mergedTheme =
    baseTheme || webUiConfig
      ? {
          ...baseTheme,
          ...(webUiConfig || {}),
        }
      : null;

  return {
    success: Boolean(res.success || webUiConfig),
    banners,
    defaultSlides,
    pageTheme: mergedTheme,
    error: res.error || '',
  };
}

export async function fetchBuyerPaymentHistory(token) {
  const res = await apiRequest('/api/v1/payments/history', { token });
  const list = Array.isArray(res.data)
    ? res.data
    : Array.isArray(res.raw?.data)
      ? res.raw.data
      : Array.isArray(res.raw?.payments)
        ? res.raw.payments
        : [];
  return {
    success: Boolean(res.success),
    payments: list,
    error: res.error || '',
  };
}

export function hasReviewAccessFromEnquiry(enquiry) {
  if (!enquiry) return false;
  return Boolean(
    enquiry.reviewAllowed === true ||
    enquiry.canReview === true ||
    enquiry.reviewAccessGranted === true ||
    enquiry.delivered === true
  );
}

export function getWebBaseUrl() {
  const explicit = String(process.env.EXPO_PUBLIC_WEB_URL || '').trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  return getBaseUrl().replace(/:\d+$/, ':3000');
}

export function resolveMediaUrl(rawUrl) {
  const u = String(rawUrl || '').trim();
  if (!u) return '';
  if (/^(https?:|data:|file:|content:)/i.test(u)) return u;
  if (u.startsWith('/images/')) {
    return `${getWebBaseUrl()}${u}`;
  }
  if (u.startsWith('/')) {
    return `${getBaseUrl()}${u}`;
  }
  return `${getBaseUrl()}/${u}`;
}

export async function markSellerNotificationsRead(
  token,
  sellerId,
  { ids = [], unreadIds = [] } = {}
) {
  return apiRequest('/api/v1/seller/notifications/read', {
    method: 'PATCH',
    body: {
      ids: Array.isArray(ids) ? ids : [],
      unreadIds: Array.isArray(unreadIds) ? unreadIds : [],
    },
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

export async function trackProductView(productId, token) {
  if (!productId) return null;
  try {
    const res = await fetch(
      `${getBaseUrl()}/api/v1/marketplace/products/${encodeURIComponent(productId)}/view`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      }
    );
    return await res.json().catch(() => null);
  } catch {
    return null;
  }
}

// [MOQ_ROLE_TIER_FEATURE] Confirm MOQ tier unlock from Buyer Notification without changing role
export async function confirmBuyerMoqUpgrade(token) {
  try {
    const res = await fetch(`${getBaseUrl()}/api/v1/buyer/moq-tier/confirm`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    const json = await res.json().catch(() => null);
    return {
      success: Boolean(res.ok && json?.success),
      data: json?.data || null,
      error: json?.message || null,
    };
  } catch (err) {
    return { success: false, data: null, error: err?.message || 'Network error' };
  }
}

export async function recordBuyerQuantityAccess(payload = {}, token) {
  const body = {
    buyerType: payload.buyerType || payload.fromCategory || '',
    selectedRange: payload.selectedRange || '',
    maxKg: payload.maxKg ?? payload.fromMaxKg ?? null,
    productId: payload.productId || null,
    productTitle: payload.productTitle || null,
    fromCategory: payload.fromCategory || payload.buyerType || null,
    fromMaxKg: payload.fromMaxKg ?? payload.maxKg ?? null,
    fromMaxValue: payload.fromMaxValue ?? payload.fromMaxKg ?? payload.maxKg ?? null,
    fromMaxUnit: payload.fromMaxUnit || payload.unit || 'kg',
    toCategory: payload.toCategory || null,
    requestedKg: payload.requestedKg ?? payload.requestedValue ?? null,
    requestedValue: payload.requestedValue ?? payload.requestedKg ?? null,
    requestedUnit: payload.requestedUnit || payload.unit || 'kg',
    unit: payload.unit || 'kg',
    quantityDetails: payload.quantityDetails || null,
    source: payload.source || 'CONNECT_CHAT_POPUP',
  };
  return apiRequest('/api/v1/buyer/quantity-access', {
    method: 'POST',
    body,
    token,
  });
}

