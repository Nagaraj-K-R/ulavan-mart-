import { eq, desc } from 'drizzle-orm';
import { db } from '../config/db.js';
import { products as productsTable, enquiries as enquiriesTable } from '../models/schema.js';
import * as userRepository from '../repositories/user.repository.js';
import * as profileRepository from '../repositories/profile.repository.js';
import * as applicationRepository from '../repositories/application.repository.js';
import * as documentRepository from '../repositories/document.repository.js';
import * as planRepository from '../repositories/plan.repository.js';
import * as categoryRequestRepository from '../repositories/categoryRequest.repository.js';
import * as otpRepository from '../repositories/otp.repository.js';
import * as paymentService from './payment.service.js';
import { signObjectUrlsDeep } from '../utils/storageSigner.js';
import {
  extractSellerProfile,
  extractBuyerProfile,
  SELLER_TYPES,
  BUYER_TYPES,
} from './application.service.js';

/**
 * Shared helper: builds keyed documents map & list from public.documents
 * linked to seller_profile_id or user_id.
 */
const buildSellerDocumentsPayload = async (sellerProfileId, userId, fallbackAppDocs = null) => {
  const userDocs = await documentRepository
    .findBySellerProfileOrUserId(sellerProfileId || null, userId)
    .catch(() => []);

  const documentsMap = {};
  const uploadedDocs = [];

  if (Array.isArray(userDocs)) {
    for (const d of userDocs) {
      const key = String(d.documentType || '').trim().toUpperCase();
      const previewUrl = `/api/v1/documents/${encodeURIComponent(d.id)}/view?userId=${encodeURIComponent(userId)}`;
      const entry = {
        documentId: d.id,
        sellerProfileId: d.sellerProfileId || sellerProfileId || null,
        documentType: key || d.documentType || 'UPLOADED_DOCUMENT',
        fileName: d.fileName,
        fileSize: Number(d.fileSize || 0),
        mimeType: d.mimeType || '',
        url: d.fileUrl || previewUrl,
        previewUrl,
        status: d.status || 'UPLOADED',
        uploadedAt: d.createdAt || null,
      };
      uploadedDocs.push(entry);
      if (key && !documentsMap[key]) {
        documentsMap[key] = entry;
      }
    }
  }

  if (fallbackAppDocs && typeof fallbackAppDocs === 'object') {
    for (const [k, v] of Object.entries(fallbackAppDocs)) {
      if (v && typeof v === 'object') {
        documentsMap[k] = { ...(documentsMap[k] || {}), ...v };
      }
    }
  }

  return { documentsMap, uploadedDocs };
};

/**
 * Service: Live check of current user onboarding status
 * @param {string} userId
 * @returns {Promise<object>}
 */
export const getUserStatusService = async (userId) => {
  if (!userId) {
    const error = new Error('User authentication required.');
    error.statusCode = 401;
    throw error;
  }

  // Run pending Razorpay reconciliation in background so /api/user/me never stalls on external gateway latency
  paymentService.reconcilePendingPaymentsForUserService(userId).catch(() => null);

  const user = await userRepository.findById(userId);
  if (!user) {
    const error = new Error('User not found.');
    error.statusCode = 404;
    throw error;
  }

  const [sellerState, buyerState, buyerProfile] = await Promise.all([
    profileRepository.getSellerApprovalState(userId, user),
    profileRepository.getBuyerApprovalState(userId, user),
    profileRepository.findBuyerByUserId(userId),
  ]);

  const [docBundle, buyerApp, sellerApp] = await Promise.all([
    buildSellerDocumentsPayload(sellerState?.sellerProfileId || null, userId),
    !user.buyerPaid && !buyerProfile
      ? applicationRepository.findLatestByUserIdAndRole(userId, 'BUYER')
      : Promise.resolve(null),
    !user.sellerOnboarded && !sellerState.hasSellerProfile
      ? applicationRepository.findLatestByUserIdAndRole(userId, 'SELLER')
      : Promise.resolve(null),
  ]);

  const hasSellerDraft = Boolean(
    !user.sellerOnboarded &&
    !user.sellerPaid &&
    (sellerState.hasSellerProfile || sellerApp) &&
    sellerState.sellerStatus !== 'Approved'
  );
  const sellerPaymentRequested = Boolean(sellerState.sellerApproved && !user.sellerPaid);
  const buyerPaymentRequested = Boolean(buyerState.buyerApproved && !user.buyerPaid);
  const hasBuyerDraft = Boolean(
    !user.buyerOnboarded &&
    !user.buyerPaid &&
    (buyerState.hasBuyerProfile || buyerProfile || buyerApp) &&
    buyerState.buyerStatus !== 'Approved'
  );

  const statusPayload = {
    id: user.id,
    userId: user.id,
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    activeRole: user.role?.toLowerCase() || 'seller',
    isVerified: Boolean(user.isVerified),
    phoneVerified: Boolean(user.phoneVerified),
    isPaid: Boolean(user.sellerPaid || user.buyerPaid),
    onboarded: Boolean(user.sellerOnboarded || user.buyerOnboarded),
    sellerOnboarded: Boolean(user.sellerOnboarded),
    sellerProfileId: sellerState?.sellerProfileId || null,
    sellerApproved: Boolean(sellerState.sellerApproved),
    sellerStatus: sellerState.sellerStatus,
    sellerPaymentRequested,
    buyerApproved: Boolean(buyerState.buyerApproved),
    buyerStatus: buyerState.buyerStatus,
    buyerType: buyerState?.buyerType || null,
    buyerCategoryId: buyerState?.buyerCategoryId || null,
    buyerProfileId: buyerState?.buyerProfileId || null,
    buyerResolvedCategoryMapping: buyerState?.resolvedCategoryMapping || null,
    buyerPaymentRequested,
    hasSellerDraft,
    hasBuyerDraft,
    buyerOnboarded: Boolean(user.buyerOnboarded),
    sellerPaid: Boolean(user.sellerPaid),
    buyerPaid: Boolean(user.buyerPaid),
    documents: docBundle.documentsMap,
    uploadedDocs: docBundle.uploadedDocs,
    status: 'active',
  };

  return {
    success: true,
    user: statusPayload,
  };
};

/**
 * Service: Fetch Saved Onboarding Draft (Profile, Application Snapshot & Documents)
 * Allows users whose payment failed or cancelled to resume onboarding with existing data.
 * Accessible before payment completes (only requires valid JWT).
 * @param {string} userId
 * @param {string} [requestedRole]
 * @returns {Promise<object>}
 */
export const getOnboardingDraftService = async (userId, requestedRole = 'seller') => {
  if (!userId) {
    const error = new Error('User authentication required.');
    error.statusCode = 401;
    throw error;
  }

  const normRole = String(requestedRole || 'seller').trim().toUpperCase() === 'BUYER' ? 'BUYER' : 'SELLER';

  const [sellerProfile, buyerProfile, latestApp, latestCategoryRequest, defaultPlan] = await Promise.all([
    normRole === 'SELLER' ? profileRepository.findSellerWithCategories(userId) : Promise.resolve(null),
    normRole === 'BUYER' ? profileRepository.findBuyerByUserId(userId) : Promise.resolve(null),
    applicationRepository.findLatestByUserIdAndRole(userId, normRole),
    categoryRequestRepository.findLatestByUserId(userId, normRole),
    normRole === 'SELLER'
      ? planRepository.getDefaultPlan('SELLER')
      : planRepository.findActiveById('BUYER_ANNUAL').then((p) => p || planRepository.getDefaultPlan('BUYER')),
  ]);

  const { documentsMap: docsMap } = await buildSellerDocumentsPayload(
    normRole === 'SELLER' ? sellerProfile?.id || null : null,
    userId,
    latestApp?.documents || null
  );

  const pickNonEmptyObj = (obj) => {
    if (!obj || typeof obj !== 'object') return {};
    return Object.fromEntries(
      Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
  };

  if (normRole === 'SELLER') {
    const unpackedFields = sellerProfile ? flattenSellerCategoryDetails(sellerProfile.categoryDetails) : {};
    const categoryNames = Array.isArray(sellerProfile?.connectedCategories)
      ? sellerProfile.connectedCategories.map((c) => c.name).filter(Boolean)
      : [];
    const hasPendingOtherToken = Array.isArray(sellerProfile?.sellerType)
      ? sellerProfile.sellerType.some((t) => String(t).trim().toUpperCase() === 'OTHER')
      : false;
    const fallbackSubTypes = latestApp?.subType
      ? String(latestApp.subType).split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const mergedCategoryNames = [...categoryNames];
    if (hasPendingOtherToken && !mergedCategoryNames.some((n) => n.toLowerCase() === 'other')) {
      mergedCategoryNames.push('Other');
    }
    const sellerTypes = mergedCategoryNames.length > 0 ? mergedCategoryNames : fallbackSubTypes;

    const cleanSellerPayload = pickNonEmptyObj(latestApp?.profilePayload);
    const cleanSellerProfile = pickNonEmptyObj(sellerProfile);
    const mergedSellerData = {
      ...pickNonEmptyObj(unpackedFields),
      ...cleanSellerPayload,
      ...cleanSellerProfile,
      ...(sellerTypes.length > 0 ? { sellerTypes, sellerType: sellerTypes[0] } : {}),
      ...(latestCategoryRequest?.requestedName && !cleanSellerPayload.otherCategoryName
        ? { otherCategoryName: latestCategoryRequest.requestedName }
        : {}),
      ...(latestCategoryRequest?.description && !cleanSellerPayload.otherCategoryDescription
        ? { otherCategoryDescription: latestCategoryRequest.description }
        : {}),
    };
    if (!mergedSellerData.otherSellerName && sellerProfile?.businessName) {
      mergedSellerData.otherSellerName = sellerProfile.businessName;
    }

    const defaultSellerPlan = defaultPlan;
    const unitPriceRupees = Math.round(Number(defaultSellerPlan?.priceInPaise || 36500) / 100);
    const connectedTotalPaise = Array.isArray(sellerProfile?.connectedCategories) && sellerProfile.connectedCategories.length > 0
      ? sellerProfile.connectedCategories.reduce(
          (sum, c) => sum + Number(c.priceInPaise || defaultSellerPlan?.priceInPaise || 36500),
          0
        )
      : 0;
    const payableAmount = connectedTotalPaise > 0
      ? Math.round(connectedTotalPaise / 100)
      : Math.max(1, sellerTypes.length) * unitPriceRupees;

    const signedSellerPayload = await signObjectUrlsDeep(
      { sellerData: mergedSellerData, documents: docsMap },
      'user_documents',
      3600
    );

    return {
      success: true,
      data: {
        role: 'seller',
        applicationId: latestApp?.id || null,
        overallStatus: latestApp?.overallStatus || null,
        selectedSellerTypes: sellerTypes,
        sellerData: signedSellerPayload.sellerData,
        categoryRequest: latestCategoryRequest || null,
        resolvedCategoryMapping: sellerProfile?.categoryDetails?.resolvedCategoryMapping || null,
        documents: signedSellerPayload.documents,
        payableAmount,
      },
    };
  }

  const buyerPlan = defaultPlan;
  const buyerPayableAmount = Math.round(Number(buyerPlan?.priceInPaise || 36500) / 100);

  const latestBuyerCategoryRequest = latestCategoryRequest;
  const buyerUnpacked = buyerProfile?.categoryDetails
    ? flattenSellerCategoryDetails(buyerProfile.categoryDetails)
    : {};
  const cleanBuyerPayload = pickNonEmptyObj(latestApp?.profilePayload);
  const cleanBuyerProfile = pickNonEmptyObj(buyerProfile);
  if (cleanBuyerProfile.district === 'Not specified') {
    delete cleanBuyerProfile.district;
  }
  const mergedBuyerData = {
    ...pickNonEmptyObj(buyerUnpacked),
    ...cleanBuyerPayload,
    ...cleanBuyerProfile,
    ...(latestBuyerCategoryRequest?.requestedName && !cleanBuyerPayload.otherCategoryName
      ? { otherCategoryName: latestBuyerCategoryRequest.requestedName }
      : {}),
    ...(latestBuyerCategoryRequest?.description && !cleanBuyerPayload.otherCategoryDescription
      ? { otherCategoryDescription: latestBuyerCategoryRequest.description }
      : {}),
  };

  const signedBuyerPayload = await signObjectUrlsDeep(
    { buyerData: mergedBuyerData, documents: docsMap },
    'user_documents',
    3600
  );

  return {
    success: true,
    data: {
      role: 'buyer',
      applicationId: latestApp?.id || null,
      overallStatus: latestApp?.overallStatus || null,
      buyerType: buyerProfile?.buyerType || latestApp?.subType || mergedBuyerData.buyerType || null,
      buyerData: signedBuyerPayload.buyerData,
      resolvedCategoryMapping: buyerProfile?.categoryDetails?.resolvedCategoryMapping || null,
      documents: signedBuyerPayload.documents,
      payableAmount: buyerPayableAmount,
      categoryRequest: latestBuyerCategoryRequest || null,
    },
  };
};

/**
 * Service: Complete Seller Onboarding
 * Saves seller profile details and activates seller onboarding flag.
 * Leaves buyer onboarding status untouched.
 * @param {string} userId
 * @param {object} sellerData
 * @returns {Promise<object>}
 */
export const onboardSellerService = async (userId, sellerData = {}) => {
  if (!userId) {
    const error = new Error('User authentication required.');
    error.statusCode = 401;
    throw error;
  }

  // Reconcile any gateway-captured payments missed by browser callback
  await paymentService.reconcilePendingPaymentsForUserService(userId).catch(() => null);

  const user = await userRepository.findById(userId);
  if (!user) {
    const error = new Error('User not found.');
    error.statusCode = 404;
    throw error;
  }

  // Normalize seller profile fields using clean 8-category extractor
  const subType =
    sellerData.sellerType ||
    sellerData.classification ||
    sellerData.sellerClassification ||
    sellerData.subType ||
    SELLER_TYPES.FARMER;
  const sellerPayload = await extractSellerProfile(subType, sellerData);

  // 1. Upsert seller profile via profileRepository
  await profileRepository.upsertSeller(userId, sellerPayload);

  // 2. Mark seller onboarding as active without touching buyer onboarding
  const updatedUser = await userRepository.updateSellerOnboarding(userId);

  console.log(`[ONBOARDING] Seller onboarding completed for user: ${updatedUser.id}`);

  return {
    success: true,
    message: 'Seller onboarding completed successfully.',
    user: {
      id: updatedUser.id,
      name: updatedUser.name,
      email: updatedUser.email,
      mobile: updatedUser.mobile,
      sellerOnboarded: true,
      buyerOnboarded: Boolean(updatedUser.buyerOnboarded),
    },
  };
};

/**
 * Service: Complete Buyer Onboarding
 * Saves buyer profile details and activates buyer onboarding flag.
 * Leaves seller onboarding status untouched.
 * @param {string} userId
 * @param {object} buyerData
 * @returns {Promise<object>}
 */
export const onboardBuyerService = async (userId, buyerData = {}) => {
  if (!userId) {
    const error = new Error('User authentication required.');
    error.statusCode = 401;
    throw error;
  }

  // Reconcile any gateway-captured payments missed by browser callback
  await paymentService.reconcilePendingPaymentsForUserService(userId).catch(() => null);

  const user = await userRepository.findById(userId);
  if (!user) {
    const error = new Error('User not found.');
    error.statusCode = 404;
    throw error;
  }

  // Normalize buyer profile fields using clean 7-category extractor
  const subType =
    buyerData.buyerType ||
    buyerData.classification ||
    buyerData.buyerClassification ||
    buyerData.subType ||
    BUYER_TYPES.INDIVIDUAL;
  const buyerPayload = await extractBuyerProfile(subType, {
    ...buyerData,
    userName: buyerData.userName || buyerData.name || user.name || null,
  });

  // 1. Upsert buyer profile via profileRepository
  await profileRepository.upsertBuyer(userId, buyerPayload);

  // 2. Mark buyer onboarding as active without touching seller onboarding
  const updatedUser = await userRepository.updateBuyerOnboarding(userId);

  console.log(`[ONBOARDING] Buyer onboarding completed for user: ${updatedUser.id}`);

  return {
    success: true,
    message: 'Buyer onboarding completed successfully.',
    user: {
      id: updatedUser.id,
      name: updatedUser.name,
      email: updatedUser.email,
      mobile: updatedUser.mobile,
      sellerOnboarded: Boolean(updatedUser.sellerOnboarded),
      buyerOnboarded: true,
    },
  };
};

/**
 * Unpacks nested category objects from categoryDetails onto root for frontend consumption
 * without duplicating them inside the database JSONB.
 */
export const flattenSellerCategoryDetails = (categoryDetails) => {
  if (!categoryDetails || typeof categoryDetails !== 'object') return {};
  const unpacked = {};
  for (const [key, val] of Object.entries(categoryDetails)) {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      Object.assign(unpacked, val);
    } else {
      unpacked[key] = val;
    }
  }
  return unpacked;
};

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;
const DEFAULT_IST_TZ_OFFSET_MINUTES = -330;
const ALLOWED_DASHBOARD_RANGES = ['1D', '7D', '30D'];
const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function normalizeDashboardRange(rawRange) {
  const upper = String(rawRange || '7D').trim().toUpperCase();
  return ALLOWED_DASHBOARD_RANGES.includes(upper) ? upper : '7D';
}

function formatHourLabel(utcHour24) {
  const h = ((utcHour24 % 24) + 24) % 24;
  if (h === 0) return '12am';
  if (h === 12) return '12pm';
  return h < 12 ? `${h}am` : `${h - 12}pm`;
}

function buildSellerRangeBuckets(range, nowMs, tzOffsetMinutes = DEFAULT_IST_TZ_OFFSET_MINUTES) {
  const safeOffset = Number.isFinite(tzOffsetMinutes) ? tzOffsetMinutes : DEFAULT_IST_TZ_OFFSET_MINUTES;
  // Convert JS getTimezoneOffset() (UTC - local, e.g. -330 for IST) to local shift in ms
  const localShiftMs = -safeOffset * 60 * 1000;
  const shiftedNow = new Date(nowMs + localShiftMs);

  if (range === '1D') {
    // Align end of latest 4-hour bucket to top of next local hour
    const alignedLocalEnd = Date.UTC(
      shiftedNow.getUTCFullYear(),
      shiftedNow.getUTCMonth(),
      shiftedNow.getUTCDate(),
      shiftedNow.getUTCHours() + 1,
      0,
      0,
      0
    );
    const alignedUtcEnd = alignedLocalEnd - localShiftMs;
    const buckets = [];
    for (let slot = 5; slot >= 0; slot--) {
      const end = alignedUtcEnd - slot * 4 * MS_PER_HOUR;
      const start = end - 4 * MS_PER_HOUR;
      const localEndDt = new Date(end + localShiftMs);
      buckets.push({
        label: slot === 0 ? 'Now' : formatHourLabel(localEndDt.getUTCHours()),
        start,
        end,
        listings: 0,
        enquiries: 0,
        views: 0,
      });
    }
    return buckets;
  }

  const localTodayStartMs =
    Date.UTC(
      shiftedNow.getUTCFullYear(),
      shiftedNow.getUTCMonth(),
      shiftedNow.getUTCDate(),
      0,
      0,
      0,
      0
    ) - localShiftMs;

  if (range === '30D') {
    const windowSpecs = [
      { label: 'Wk 1', startOffset: 29, endOffset: 21 },
      { label: 'Wk 2', startOffset: 20, endOffset: 14 },
      { label: 'Wk 3', startOffset: 13, endOffset: 7 },
      { label: 'This Wk', startOffset: 6, endOffset: 0 },
    ];
    return windowSpecs.map((w) => ({
      label: w.label,
      start: localTodayStartMs - w.startOffset * MS_PER_DAY,
      end: localTodayStartMs - (w.endOffset - 1) * MS_PER_DAY,
      listings: 0,
      enquiries: 0,
      views: 0,
    }));
  }

  // Default 7D: 7 daily buckets ending Today
  const buckets = [];
  for (let offset = 6; offset >= 0; offset--) {
    const start = localTodayStartMs - offset * MS_PER_DAY;
    const end = start + MS_PER_DAY;
    const localDay = new Date(start + localShiftMs);
    buckets.push({
      label: offset === 0 ? 'Today' : SHORT_WEEKDAYS[localDay.getUTCDay()],
      start,
      end,
      listings: 0,
      enquiries: 0,
      views: 0,
    });
  }
  return buckets;
}

function buildSellerAnalyticsMap(sellerProducts = [], sellerEnquiries = [], tzOffsetMinutes) {
  const nowMs = Date.now();
  const analytics = {};

  for (const r of ALLOWED_DASHBOARD_RANGES) {
    const buckets = buildSellerRangeBuckets(r, nowMs, tzOffsetMinutes);

    for (const p of sellerProducts) {
      const ts = new Date(p.createdAt || p.updatedAt || 0).getTime();
      if (!Number.isFinite(ts) || ts <= 0) continue;
      const match = buckets.find((b) => ts >= b.start && ts < b.end);
      if (match) {
        match.listings += 1;
        match.views += Number(p.viewsCount || 0);
      }
    }

    for (const e of sellerEnquiries) {
      const ts = new Date(e.createdAt || e.updatedAt || 0).getTime();
      if (!Number.isFinite(ts) || ts <= 0) continue;
      const match = buckets.find((b) => ts >= b.start && ts < b.end);
      if (match) {
        match.enquiries += 1;
      }
    }

    analytics[r] = buckets.map((b) => ({
      label: b.label,
      start: b.start,
      end: b.end,
      listings: b.listings,
      enquiries: b.enquiries,
      views: b.views,
    }));
  }

  return analytics;
}

/**
 * Service: Fetch Seller Dashboard
 * Guard: Requires user.sellerOnboarded === true
 * @param {string} userId
 * @param {{ range?: string, tzOffset?: number }} [options]
 * @returns {Promise<object>}
 */
export const getSellerDashboardService = async (userId, options = {}) => {
  if (!userId) {
    const error = new Error('User authentication required.');
    error.statusCode = 401;
    throw error;
  }

  // Reconcile any gateway-captured payments missed by browser callback
  await paymentService.reconcilePendingPaymentsForUserService(userId).catch(() => null);

  const user = await userRepository.findById(userId);
  if (!user) {
    const error = new Error('User not found.');
    error.statusCode = 404;
    throw error;
  }

  if (!user.sellerOnboarded) {
    const error = new Error('Access Denied: Please complete seller onboarding first.');
    error.statusCode = 403;
    throw error;
  }

  const sellerState = await profileRepository.getSellerApprovalState(userId, user);
  if (!sellerState.sellerApproved) {
    const msg =
      sellerState.sellerStatus === 'Rejected'
        ? 'Access Denied: Your seller application was rejected by the Admin.'
        : sellerState.sellerStatus === 'Suspended'
          ? 'Access Denied: Your seller account is suspended by the Admin.'
          : 'Access Denied: Your seller account is pending Admin approval.';
    const error = new Error(msg);
    error.statusCode = 403;
    throw error;
  }

  if (!user.sellerPaid) {
    const error = new Error(
      'Payment Pending: Your seller profile is approved! Complete your activation payment to open Seller Dashboard.'
    );
    error.statusCode = 403;
    error.code = 'SELLER_PAYMENT_REQUIRED';
    throw error;
  }

  const [profile, sellerProducts, sellerEnquiries] = await Promise.all([
    profileRepository.findSellerWithCategories(userId),
    db
      .select()
      .from(productsTable)
      .where(eq(productsTable.sellerId, userId))
      .orderBy(desc(productsTable.createdAt)),
    db
      .select()
      .from(enquiriesTable)
      .where(eq(enquiriesTable.sellerId, userId))
      .orderBy(desc(enquiriesTable.createdAt)),
  ]);

  const unpackedFields = profile ? flattenSellerCategoryDetails(profile.categoryDetails) : {};
  const docBundle = await buildSellerDocumentsPayload(profile?.id || null, userId);
  const flattenedProfile = profile
    ? {
        ...profile,
        ...unpackedFields,
        connectedCategories: profile.connectedCategories || [],
        documents: docBundle.documentsMap,
        uploadedDocs: docBundle.uploadedDocs,
      }
    : null;

  const activeRange = normalizeDashboardRange(options?.range);
  const analytics = buildSellerAnalyticsMap(sellerProducts, sellerEnquiries, options?.tzOffset);
  const activeBuckets = analytics[activeRange] || analytics['7D'];

  const publishedCount = sellerProducts.filter((p) =>
    ['PUBLISHED', 'APPROVED', 'ACTIVE', 'LIVE'].includes(String(p.status || '').toUpperCase())
  ).length;
  const pendingCount = sellerProducts.filter((p) =>
    ['SUBMITTED', 'UNDER_REVIEW', 'PENDING_REVIEW'].includes(String(p.status || '').toUpperCase())
  ).length;
  const awaitingReplyCount = sellerEnquiries.filter((e) =>
    ['NEW', 'SENT', 'OPEN', 'PENDING', 'UNREAD'].includes(String(e.status || '').toUpperCase())
  ).length;
  const totalViews = sellerProducts.reduce((sum, p) => sum + Number(p.viewsCount || 0), 0);

  return {
    success: true,
    data: {
      seller: {
        id: user.id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        sellerOnboarded: true,
      },
      profile: flattenedProfile,
      activeRange,
      analytics,
      rangeSummary: {
        range: activeRange,
        listings: activeBuckets.reduce((sum, b) => sum + b.listings, 0),
        enquiries: activeBuckets.reduce((sum, b) => sum + b.enquiries, 0),
        views: activeBuckets.reduce((sum, b) => sum + b.views, 0),
      },
      stats: {
        totalProducts: sellerProducts.length,
        liveCount: publishedCount,
        pendingCount,
        totalEnquiries: sellerEnquiries.length,
        awaitingReply: awaitingReplyCount,
        totalViews,
      },
      metrics: {
        totalListings: sellerProducts.length,
        publishedListings: publishedCount,
        pendingListings: pendingCount,
        totalEnquiries: sellerEnquiries.length,
        awaitingReply: awaitingReplyCount,
        totalViews,
        activeOrders: sellerEnquiries.length,
        revenue: 0,
      },
      listings: sellerProducts.slice(0, 20),
    },
  };
};

/**
 * Service: Fetch Buyer Marketplace
 * Guard: Requires user.buyerOnboarded === true
 * @param {string} userId
 * @returns {Promise<object>}
 */
export const getBuyerMarketplaceService = async (userId) => {
  if (!userId) {
    const error = new Error('User authentication required.');
    error.statusCode = 401;
    throw error;
  }

  // Reconcile any gateway-captured payments missed by browser callback
  await paymentService.reconcilePendingPaymentsForUserService(userId).catch(() => null);

  const user = await userRepository.findById(userId);
  if (!user) {
    const error = new Error('User not found.');
    error.statusCode = 404;
    throw error;
  }

  if (!user.buyerOnboarded) {
    const error = new Error('Access Denied: Please complete buyer onboarding first.');
    error.statusCode = 403;
    throw error;
  }

  const profile = await profileRepository.findBuyerByUserId(userId);
  const flattenedProfile = profile
    ? {
        ...profile,
        ...(profile.categoryDetails || {}),
      }
    : null;

  return {
    success: true,
    data: {
      buyer: {
        id: user.id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        buyerOnboarded: true,
      },
      profile: flattenedProfile,
      marketplace: {
        featuredCommodities: ['Paddy', 'Turmeric', 'Coconut', 'Tomato', 'Banana', 'Sugarcane'],
        suppliersCount: 150,
      },
    },
  };
};

/**
 * Service: Fetch Seller Profile with Flattened Category Attributes
 * Unpacks categoryDetails into root properties for seamless frontend consumption.
 * @param {string} userId
 * @returns {Promise<object>}
 */
export const getSellerProfileService = async (userId) => {
  if (!userId) {
    const error = new Error('User authentication required.');
    error.statusCode = 401;
    throw error;
  }

  const [profile, user] = await Promise.all([
    profileRepository.findSellerWithCategories(userId),
    userRepository.findById(userId),
  ]);
  if (!profile) {
    const error = new Error('Seller profile not found. Please complete seller onboarding first.');
    error.statusCode = 404;
    throw error;
  }

  const { categoryDetails, connectedCategories, ...baseProfile } = profile;
  const docBundle = await buildSellerDocumentsPayload(profile.id, userId);
  const authoritativePhoneVerified = Boolean(user?.phoneVerified);
  const syncedCategoryDetails =
    categoryDetails && typeof categoryDetails === 'object'
      ? { ...categoryDetails, phoneVerified: authoritativePhoneVerified }
      : categoryDetails;
  const unpackedFields = flattenSellerCategoryDetails(syncedCategoryDetails);
  const flattenedProfile = {
    ...baseProfile,
    categoryDetails: syncedCategoryDetails,
    ...unpackedFields,
    ...(user
      ? {
          name: user.name,
          email: user.email,
          mobile: user.mobile,
          phoneVerified: authoritativePhoneVerified,
        }
      : {
          phoneVerified: false,
        }),
    connectedCategories: connectedCategories || [],
    documents: docBundle.documentsMap,
    uploadedDocs: docBundle.uploadedDocs,
  };

  return {
    success: true,
    profile: flattenedProfile,
  };
};

/**
 * Service: Update Seller Profile Details
 * Validates, re-extracts, and updates seller profile in PostgreSQL.
 * Also syncs account name and mobile number changes on public.users.
 * @param {string} userId
 * @param {object} updatedFields
 * @returns {Promise<object>}
 */
export const updateSellerProfileService = async (userId, updatedFields = {}) => {
  if (!userId) {
    const error = new Error('User authentication required.');
    error.statusCode = 401;
    throw error;
  }

  const [existing, currentUser] = await Promise.all([
    profileRepository.findSellerByUserId(userId),
    userRepository.findById(userId),
  ]);
  if (!existing) {
    const error = new Error('Seller profile not found. Please complete onboarding first.');
    error.statusCode = 404;
    throw error;
  }

  // Handle account-level updates (name / mobile) on public.users
  const userUpdates = {};
  let mobileChanged = false;

  const incomingName = updatedFields.name ?? updatedFields.ownerName;
  if (incomingName !== undefined && String(incomingName).trim()) {
    const cleanName = String(incomingName).trim();
    if (cleanName.length < 2) {
      const error = new Error('Name must be at least 2 characters long.');
      error.statusCode = 400;
      throw error;
    }
    if (currentUser && cleanName !== currentUser.name) {
      userUpdates.name = cleanName;
    }
  }

  const incomingPhoneRaw = updatedFields.mobile ?? updatedFields.phone;
  if (incomingPhoneRaw !== undefined && String(incomingPhoneRaw).trim() !== '') {
    const digits = String(incomingPhoneRaw).replace(/\D/g, '');
    const cleanMobile = digits.length === 12 && digits.startsWith('91')
      ? digits.slice(2)
      : digits.slice(-10);

    if (!/^\d{10}$/.test(cleanMobile)) {
      const error = new Error('Please enter a valid 10-digit mobile number.');
      error.statusCode = 400;
      throw error;
    }

    const currentDigits = String(currentUser?.mobile || '').replace(/\D/g, '');
    const currentMobile10 = currentDigits.length === 12 && currentDigits.startsWith('91')
      ? currentDigits.slice(2)
      : currentDigits.slice(-10);

    if (cleanMobile !== currentMobile10) {
      const existingOwner = await userRepository.findForLogin(cleanMobile);
      if (existingOwner && existingOwner.id !== userId) {
        const error = new Error('This mobile number is already registered with another account.');
        error.statusCode = 409;
        throw error;
      }
      userUpdates.mobile = cleanMobile;
      userUpdates.phoneVerified = false;
      mobileChanged = true;
      await otpRepository.markPreviousPendingAsExpired(userId, 'MOBILE_VERIFICATION');
    }
  }

  // Merge existing fields with updatedFields for safe partial updates
  const existingUnpacked = flattenSellerCategoryDetails(existing.categoryDetails);
  const mergedData = {
    ...existing,
    ...existingUnpacked,
    ...updatedFields,
  };

  const subType = updatedFields.sellerType || existing.sellerType;
  const sellerPayload = await extractSellerProfile(subType, mergedData);

  const prevCatDetails =
    existing.categoryDetails && typeof existing.categoryDetails === 'object'
      ? existing.categoryDetails
      : {};
  const nextCatDetails =
    sellerPayload.categoryDetails && typeof sellerPayload.categoryDetails === 'object'
      ? sellerPayload.categoryDetails
      : {};

  sellerPayload.categoryDetails = {
    ...prevCatDetails,
    ...nextCatDetails,
    ...(mobileChanged
      ? {
          phoneVerified: false,
          verifiedPhone: null,
          phoneVerifiedAt: null,
        }
      : {}),
    ...(updatedFields.useAsBuyerToo !== undefined
      ? { useAsBuyerToo: Boolean(updatedFields.useAsBuyerToo) }
      : {}),
    ...(updatedFields.notificationChannels && typeof updatedFields.notificationChannels === 'object'
      ? {
          notificationChannels: {
            ...(prevCatDetails.notificationChannels || {}),
            ...updatedFields.notificationChannels,
          },
        }
      : {}),
    ...(updatedFields.preferences && typeof updatedFields.preferences === 'object'
      ? {
          preferences: {
            ...(prevCatDetails.preferences || {}),
            ...updatedFields.preferences,
          },
        }
      : {}),
  };

  let updatedUser = currentUser;
  if (Object.keys(userUpdates).length > 0) {
    updatedUser = await userRepository.update(userId, userUpdates);
  }

  const updatedProfile = await profileRepository.upsertSeller(userId, sellerPayload);
  const { categoryDetails, ...baseProfile } = updatedProfile;
  const docBundle = await buildSellerDocumentsPayload(updatedProfile.id, userId);
  const authoritativePhoneVerified = Boolean(updatedUser?.phoneVerified);
  const syncedCategoryDetails =
    categoryDetails && typeof categoryDetails === 'object'
      ? { ...categoryDetails, phoneVerified: authoritativePhoneVerified }
      : categoryDetails;
  const unpackedFields = flattenSellerCategoryDetails(syncedCategoryDetails);

  return {
    success: true,
    message: 'Seller profile updated successfully.',
    profile: {
      ...baseProfile,
      categoryDetails: syncedCategoryDetails,
      ...unpackedFields,
      documents: docBundle.documentsMap,
      uploadedDocs: docBundle.uploadedDocs,
      ...(updatedUser
        ? {
            name: updatedUser.name,
            email: updatedUser.email,
            mobile: updatedUser.mobile,
            phoneVerified: authoritativePhoneVerified,
          }
        : {
            phoneVerified: false,
          }),
    },
  };
};


