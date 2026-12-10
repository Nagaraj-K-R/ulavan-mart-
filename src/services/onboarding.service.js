import * as userRepository from '../repositories/user.repository.js';
import * as profileRepository from '../repositories/profile.repository.js';
import * as applicationRepository from '../repositories/application.repository.js';
import * as documentRepository from '../repositories/document.repository.js';
import * as planRepository from '../repositories/plan.repository.js';
import * as categoryRequestRepository from '../repositories/categoryRequest.repository.js';
import * as paymentService from './payment.service.js';
import {
  extractSellerProfile,
  extractBuyerProfile,
  SELLER_TYPES,
  BUYER_TYPES,
} from './application.service.js';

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

  // Reconcile any gateway-captured payments missed by browser callback
  await paymentService.reconcilePendingPaymentsForUserService(userId).catch(() => null);

  const user = await userRepository.findById(userId);
  if (!user) {
    const error = new Error('User not found.');
    error.statusCode = 404;
    throw error;
  }

  const sellerState = await profileRepository.getSellerApprovalState(userId, user);
  const buyerState = await profileRepository.getBuyerApprovalState(userId, user);
  const buyerProfile = await profileRepository.findBuyerByUserId(userId);
  const buyerApp = !user.buyerPaid && !buyerProfile
    ? await applicationRepository.findLatestByUserIdAndRole(userId, 'BUYER')
    : null;
  const sellerApp = !user.sellerOnboarded && !sellerState.hasSellerProfile
    ? await applicationRepository.findLatestByUserIdAndRole(userId, 'SELLER')
    : null;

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
    username: user.username,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    activeRole: user.role?.toLowerCase() || 'seller',
    isVerified: Boolean(user.isVerified),
    isPaid: Boolean(user.sellerPaid || user.buyerPaid),
    onboarded: Boolean(user.sellerOnboarded || user.buyerOnboarded),
    sellerOnboarded: Boolean(user.sellerOnboarded),
    sellerApproved: Boolean(sellerState.sellerApproved),
    sellerStatus: sellerState.sellerStatus,
    sellerPaymentRequested,
    buyerApproved: Boolean(buyerState.buyerApproved),
    buyerStatus: buyerState.buyerStatus,
    buyerPaymentRequested,
    hasSellerDraft,
    hasBuyerDraft,
    buyerOnboarded: Boolean(user.buyerOnboarded),
    sellerPaid: Boolean(user.sellerPaid),
    buyerPaid: Boolean(user.buyerPaid),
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

  const [sellerProfile, buyerProfile, latestApp, userDocs] = await Promise.all([
    normRole === 'SELLER' ? profileRepository.findSellerWithCategories(userId) : Promise.resolve(null),
    normRole === 'BUYER' ? profileRepository.findBuyerByUserId(userId) : Promise.resolve(null),
    applicationRepository.findLatestByUserIdAndRole(userId, normRole),
    documentRepository.findByUserId(userId),
  ]);

  const docsMap = {};
  if (Array.isArray(userDocs)) {
    for (const d of userDocs) {
      const key = String(d.documentType || '').trim().toUpperCase();
      if (key && !docsMap[key]) {
        docsMap[key] = {
          documentId: d.id,
          documentType: key,
          fileName: d.fileName,
          fileSize: Number(d.fileSize || 0),
          url: d.fileUrl || '',
        };
      }
    }
  }
  if (latestApp?.documents && typeof latestApp.documents === 'object') {
    for (const [k, v] of Object.entries(latestApp.documents)) {
      if (v && typeof v === 'object') {
        docsMap[k] = { ...(docsMap[k] || {}), ...v };
      }
    }
  }

  if (normRole === 'SELLER') {
    const unpackedFields = sellerProfile ? flattenSellerCategoryDetails(sellerProfile.categoryDetails) : {};
    const categoryNames = Array.isArray(sellerProfile?.connectedCategories)
      ? sellerProfile.connectedCategories.map((c) => c.name).filter(Boolean)
      : [];
    const hasPendingOtherToken = Array.isArray(sellerProfile?.sellerType)
      ? sellerProfile.sellerType.some((t) => String(t).trim().toUpperCase() === 'OTHER')
      : false;
    const latestCategoryRequest = await categoryRequestRepository.findLatestByUserId(userId);
    const fallbackSubTypes = latestApp?.subType
      ? String(latestApp.subType).split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const mergedCategoryNames = [...categoryNames];
    if (hasPendingOtherToken && !mergedCategoryNames.some((n) => n.toLowerCase() === 'other')) {
      mergedCategoryNames.push('Other');
    }
    const sellerTypes = mergedCategoryNames.length > 0 ? mergedCategoryNames : fallbackSubTypes;

    const mergedSellerData = {
      ...(sellerProfile || {}),
      ...unpackedFields,
      ...(latestApp?.profilePayload && typeof latestApp.profilePayload === 'object' ? latestApp.profilePayload : {}),
      ...(sellerTypes.length > 0 ? { sellerTypes, sellerType: sellerTypes[0] } : {}),
      ...(latestCategoryRequest?.requestedName && !latestApp?.profilePayload?.otherCategoryName
        ? { otherCategoryName: latestCategoryRequest.requestedName }
        : {}),
      ...(latestCategoryRequest?.description && !latestApp?.profilePayload?.otherCategoryDescription
        ? { otherCategoryDescription: latestCategoryRequest.description }
        : {}),
    };
    if (!mergedSellerData.otherSellerName && sellerProfile?.businessName) {
      mergedSellerData.otherSellerName = sellerProfile.businessName;
    }

    const defaultSellerPlan = await planRepository.getDefaultPlan('SELLER');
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

    return {
      success: true,
      data: {
        role: 'seller',
        applicationId: latestApp?.id || null,
        overallStatus: latestApp?.overallStatus || null,
        selectedSellerTypes: sellerTypes,
        sellerData: mergedSellerData,
        categoryRequest: latestCategoryRequest || null,
        documents: docsMap,
        payableAmount,
      },
    };
  }

  const buyerPlan =
    (await planRepository.findActiveById('BUYER_ANNUAL')) ||
    (await planRepository.getDefaultPlan('BUYER'));
  const buyerPayableAmount = Math.round(Number(buyerPlan?.priceInPaise || 36500) / 100);

  const latestBuyerCategoryRequest = await categoryRequestRepository.findLatestByUserId(userId);
  const buyerUnpacked = buyerProfile?.categoryDetails
    ? flattenSellerCategoryDetails(buyerProfile.categoryDetails)
    : {};
  const mergedBuyerData = {
    ...(buyerProfile || {}),
    ...buyerUnpacked,
    ...(latestApp?.profilePayload && typeof latestApp.profilePayload === 'object' ? latestApp.profilePayload : {}),
    ...(latestBuyerCategoryRequest?.requestedName && !latestApp?.profilePayload?.otherCategoryName
      ? { otherCategoryName: latestBuyerCategoryRequest.requestedName }
      : {}),
    ...(latestBuyerCategoryRequest?.description && !latestApp?.profilePayload?.otherCategoryDescription
      ? { otherCategoryDescription: latestBuyerCategoryRequest.description }
      : {}),
  };

  return {
    success: true,
    data: {
      role: 'buyer',
      applicationId: latestApp?.id || null,
      overallStatus: latestApp?.overallStatus || null,
      buyerType: buyerProfile?.buyerType || latestApp?.subType || mergedBuyerData.buyerType || null,
      buyerData: mergedBuyerData,
      documents: docsMap,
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

/**
 * Service: Fetch Seller Dashboard
 * Guard: Requires user.sellerOnboarded === true
 * @param {string} userId
 * @returns {Promise<object>}
 */
export const getSellerDashboardService = async (userId) => {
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

  const profile = await profileRepository.findSellerWithCategories(userId);
  const unpackedFields = profile ? flattenSellerCategoryDetails(profile.categoryDetails) : {};
  const flattenedProfile = profile
    ? {
        ...profile,
        ...unpackedFields,
        connectedCategories: profile.connectedCategories || [],
      }
    : null;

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
      metrics: {
        totalListings: 0,
        activeOrders: 0,
        revenue: 0,
      },
      listings: [],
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

  const profile = await profileRepository.findSellerWithCategories(userId);
  if (!profile) {
    const error = new Error('Seller profile not found. Please complete seller onboarding first.');
    error.statusCode = 404;
    throw error;
  }

  const { categoryDetails, connectedCategories, ...baseProfile } = profile;
  const unpackedFields = flattenSellerCategoryDetails(categoryDetails);
  const flattenedProfile = {
    ...baseProfile,
    categoryDetails,
    ...unpackedFields,
    connectedCategories: connectedCategories || [],
  };

  return {
    success: true,
    profile: flattenedProfile,
  };
};

/**
 * Service: Update Seller Profile Details
 * Validates, re-extracts, and updates seller profile in PostgreSQL.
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

  const existing = await profileRepository.findSellerByUserId(userId);
  if (!existing) {
    const error = new Error('Seller profile not found. Please complete onboarding first.');
    error.statusCode = 404;
    throw error;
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

  const updatedProfile = await profileRepository.upsertSeller(userId, sellerPayload);
  const { categoryDetails, ...baseProfile } = updatedProfile;
  const unpackedFields = flattenSellerCategoryDetails(categoryDetails);

  return {
    success: true,
    message: 'Seller profile updated successfully.',
    profile: {
      ...baseProfile,
      categoryDetails,
      ...unpackedFields,
    },
  };
};


