import crypto from 'node:crypto';
import * as profileRepository from '../repositories/profile.repository.js';
import * as applicationRepository from '../repositories/application.repository.js';
import * as userRepository from '../repositories/user.repository.js';
import * as documentRepository from '../repositories/document.repository.js';
import * as categoryRepository from '../repositories/category.repository.js';
import * as categoryRequestRepository from '../repositories/categoryRequest.repository.js';
import * as autoBotService from './autoBot.service.js';

/**
 * 8 Dynamic Seller Classification Categories
 */
export const SELLER_TYPES = Object.freeze({
  FARMER: 'Farmer',
  AGRICULTURAL_PRODUCER: 'Agricultural Producer',
  ORGANIC_PRODUCER: 'Organic Producer',
  RAW_MATERIAL_PROVIDER: 'Raw-Material Provider',
  INGREDIENT_PRODUCER: 'Ingredient Producer',
  MANUFACTURER: 'Manufacturer',
  VALUE_ADDED_MANUFACTURER: 'Value-Added Manufacturer',
  OTHER: 'Other',
});

/**
 * 7 Dynamic Buyer Classification Categories
 */
export const BUYER_TYPES = Object.freeze({
  INDIVIDUAL: 'Individual',
  BUSINESS: 'Business',
  MANUFACTURER: 'Manufacturer',
  FOOD_PROCESSOR: 'Food Processor',
  BAKERY_OR_FOOD_BUSINESS: 'Bakery or Food Business',
  RESELLER: 'Reseller',
  OTHER: 'Other',
});

/**
 * Resolves category input (array or string) to master category IDs dynamically from public.seller_categories table
 * @param {Array|string} input
 * @param {Array<object>} [cachedCategories]
 * @returns {Promise<Array<string>>}
 */
export const resolveCategoryIds = async (input, cachedCategories = null) => {
  const activeCategories = Array.isArray(cachedCategories) && cachedCategories.length > 0
    ? cachedCategories
    : await categoryRepository.findAllActiveWithPlans();

  if (!input) {
    return activeCategories.length > 0 ? [activeCategories[0].id] : [];
  }

  let rawList = [];
  if (Array.isArray(input)) {
    rawList = input;
  } else if (typeof input === 'string') {
    const trimmed = input.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      rawList = trimmed.slice(1, -1).split(',').map((s) => s.trim().replace(/^"|"$/g, '')).filter(Boolean);
    } else {
      rawList = trimmed.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }

  const ids = [];
  for (const item of rawList) {
    const clean = String(item).trim().toLowerCase();
    if (!clean) continue;

    // 1. Direct match by id in product_categories (e.g. 'CAT-SEL-01', 'cat_...')
    const matchById = activeCategories.find((cat) => String(cat.id).trim().toLowerCase() === clean);
    if (matchById) {
      ids.push(matchById.id);
      continue;
    }

    // 2. Match by name in product_categories
    const matchByName = activeCategories.find((cat) => String(cat.name).trim().toLowerCase() === clean);
    if (matchByName) {
      ids.push(matchByName.id);
      continue;
    }

    // 4. Preserve custom "Other" classification request token until Admin maps/creates category
    if (clean === 'other' || clean === 'other classification' || clean === 'custom') {
      ids.push('OTHER');
      continue;
    }

    if (/^CAT-SEL-\d+$/i.test(item.trim())) {
      ids.push(item.trim().toUpperCase());
    }
  }

  const unique = [...new Set(ids)];
  return unique.length > 0
    ? unique
    : (activeCategories.length > 0 ? [activeCategories[0].id] : []);
};

/**
 * Extracts form data for a specific category (by id or name) from the submitted profile payload
 * @param {string} categoryIdentifierOrObj
 * @param {object} profile
 * @returns {object}
 */
export const extractCategoryDataForCode = (categoryIdentifierOrObj, profile = {}) => {
  const catObj =
    categoryIdentifierOrObj && typeof categoryIdentifierOrObj === 'object'
      ? categoryIdentifierOrObj
      : null;
  const normId = String(catObj ? catObj.id : categoryIdentifierOrObj || '').trim().toLowerCase();
  const normName = String(catObj ? catObj.name : categoryIdentifierOrObj || '').trim().toLowerCase();
  const data = {};

  if (normId === 'cat-sel-01' || normName === 'farmer' || normName.includes('farmer & agricultural')) {
    const farmerFarmName = profile.farmerFarmName?.trim() || profile.farmName?.trim() || null;
    if (farmerFarmName) data.farmerFarmName = farmerFarmName;
  } else if (normId === 'cat-sel-02' || normName === 'agricultural producer' || normName.startsWith('agricultural producer')) {
    const fpoName = profile.fpoName?.trim() || null;
    const fpoStructure = profile.fpoStructure || 'Farmer Producer Company (FPC)';
    const fpoIsRegistered = profile.fpoIsRegistered || 'No';
    const fpoRegNumber = fpoIsRegistered === 'Yes' ? profile.fpoRegNumber?.trim() || null : null;
    if (fpoName || fpoRegNumber) {
      data.fpoName = fpoName;
      data.fpoStructure = fpoStructure;
      data.fpoIsRegistered = fpoIsRegistered;
      if (fpoRegNumber) data.fpoRegNumber = fpoRegNumber;
    }
  } else if (normId === 'cat-sel-03' || normId === 'cat_organic_products' || normName.includes('organic')) {
    const organicFarmName = profile.organicFarmName?.trim() || null;
    const organicCertStatus = profile.organicCertStatus || 'Certified Organic (NPOP)';
    const organicHasLicense = profile.organicHasLicense || 'No';
    const organicScopeNumber = organicHasLicense === 'Yes' ? profile.organicScopeNumber?.trim() || null : null;
    if (organicFarmName || organicScopeNumber) {
      data.organicFarmName = organicFarmName;
      data.organicCertStatus = organicCertStatus;
      data.organicHasLicense = organicHasLicense;
      if (organicScopeNumber) data.organicScopeNumber = organicScopeNumber;
    }
  } else if (normId === 'cat-sel-04' || normId === 'cat_raw_materials' || normName.includes('raw-material') || normName.includes('raw material')) {
    const rawProviderName = profile.rawProviderName?.trim() || null;
    if (rawProviderName) data.rawProviderName = rawProviderName;
  } else if (normId === 'cat-sel-05' || normId === 'cat_derived_ingredients' || normName.includes('ingredient')) {
    const ingProducerName = profile.ingProducerName?.trim() || null;
    const ingHasFssai = profile.ingHasFssai || 'No';
    const ingFssaiNumber = ingHasFssai === 'Yes' ? profile.ingFssaiNumber?.trim() || null : null;
    if (ingProducerName) {
      data.ingProducerName = ingProducerName;
      data.ingHasFssai = ingHasFssai;
      if (ingFssaiNumber) data.ingFssaiNumber = ingFssaiNumber;
    }
  } else if (normId === 'cat-sel-06' || normName === 'manufacturer') {
    const mfgSellerName = profile.mfgSellerName?.trim() || null;
    const mfgHasFssai = profile.mfgHasFssai || 'No';
    const mfgFssaiNumber = mfgHasFssai === 'Yes' ? profile.mfgFssaiNumber?.trim() || null : null;
    if (mfgSellerName) {
      data.mfgSellerName = mfgSellerName;
      data.mfgHasFssai = mfgHasFssai;
      if (mfgFssaiNumber) data.mfgFssaiNumber = mfgFssaiNumber;
    }
  } else if (normId === 'cat-sel-07' || normId === 'cat_value_added' || normName.includes('value-added') || normName.includes('value added')) {
    const vaBrandName = profile.vaBrandName?.trim() || null;
    const vaHasFssai = profile.vaHasFssai || 'No';
    const vaFssaiNumber = vaHasFssai === 'Yes' ? profile.vaFssaiNumber?.trim() || null : null;
    if (vaBrandName) {
      data.vaBrandName = vaBrandName;
      data.vaHasFssai = vaHasFssai;
      if (vaFssaiNumber) data.vaFssaiNumber = vaFssaiNumber;
    }
  } else if (normId === 'cat-sel-08' || normName === 'other') {
    const otherSellerName = profile.otherSellerName?.trim() || profile.businessName?.trim() || null;
    const otherActivity = profile.otherActivity?.trim() || null;
    if (otherSellerName || otherActivity) {
      if (otherSellerName) data.otherSellerName = otherSellerName;
      if (otherActivity) data.otherActivity = otherActivity;
    }
  }

  // Also support category details pre-keyed by id or name in profile payload
  for (const key of [catObj?.id, catObj?.name, !catObj ? categoryIdentifierOrObj : null].filter(Boolean)) {
    if (profile[key] && typeof profile[key] === 'object') {
      Object.assign(data, profile[key]);
    }
    if (profile.categoryDetails?.[key] && typeof profile.categoryDetails[key] === 'object') {
      Object.assign(data, profile.categoryDetails[key]);
    }
  }

  return data;
};

/**
 * Helper: Extract unified search attributes and category-specific details
 * across all dynamic seller classifications with zero data loss.
 * Fetches category metadata dynamically from public.seller_categories in Supabase.
 * @param {string|Array} subType
 * @param {object} profile
 * @param {Array<object>} [cachedCategories]
 * @returns {Promise<object>}
 */
export const extractSellerProfile = async (subType, profile = {}, cachedCategories = null) => {
  const activeCategories = Array.isArray(cachedCategories) && cachedCategories.length > 0
    ? cachedCategories
    : await categoryRepository.findAllActiveWithPlans();

  const rawCategoryInput =
    profile.categoryIds ||
    profile.selectedCategories ||
    profile.selectedSellerTypes ||
    subType ||
    profile.sellerType ||
    '';
  const categoryIds = await resolveCategoryIds(rawCategoryInput, activeCategories);

  // Common location fields
  const state = profile.state ? String(profile.state).trim() : null;
  const district = profile.district ? String(profile.district).trim() : null;
  const pinCode = profile.pinCode || profile.pincode ? String(profile.pinCode || profile.pincode).trim() : null;
  const farmAddress = profile.farmAddress || profile.address ? String(profile.farmAddress || profile.address).trim() : null;

  // Store dynamic onboarding compliance answers + category snapshots cleanly in categoryDetails
  const onboardingDetails =
    profile.onboardingDetails && typeof profile.onboardingDetails === 'object'
      ? profile.onboardingDetails
      : {};

  const categoryDetails = {
    ...onboardingDetails,
  };

  for (const category of activeCategories) {
    if (!categoryIds.includes(category.id)) continue;
    const catData = extractCategoryDataForCode(category, profile);
    categoryDetails[category.id] = {
      categoryId: category.id,
      categoryName: category.name,
      ...(catData || {}),
    };
  }

  if (categoryIds.includes('OTHER')) {
    const requestedName =
      profile.otherCategoryName?.trim() ||
      profile.requestedCategoryName?.trim() ||
      profile.otherSellerName?.trim() ||
      '';
    const description =
      profile.otherCategoryDescription?.trim() ||
      profile.requestedCategoryDescription?.trim() ||
      profile.otherActivity?.trim() ||
      '';
    categoryDetails.otherCategoryRequest = {
      requestedName: requestedName || 'Custom Classification',
      description,
    };
  }

  // Derive unified businessName from static input or legacy category details
  let businessName =
    profile.businessName?.trim() ||
    profile.otherSellerName?.trim() ||
    profile.farmName?.trim() ||
    '';
  if (!businessName) {
    for (const catId of categoryIds) {
      const details = categoryDetails[catId];
      if (details) {
        businessName =
          details.farmerFarmName ||
          details.fpoName ||
          details.organicFarmName ||
          details.rawProviderName ||
          details.ingProducerName ||
          details.mfgSellerName ||
          details.vaBrandName ||
          details.otherSellerName ||
          '';
        if (businessName) break;
      }
    }
  }
  if (!businessName) businessName = 'Agri Enterprise';

  const aadhaarNumber =
    String(profile.aadhaarNumber || onboardingDetails.aadhaarNumber || '')
      .replace(/\D/g, '')
      .slice(0, 12) || null;
  delete categoryDetails.aadhaarNumber;
  delete categoryDetails.state;

  return {
    sellerType: categoryIds,
    businessName,
    state,
    district: district || 'Not specified',
    pinCode,
    farmAddress,
    aadhaarNumber,
    categoryDetails,
  };
};

/**
 * Helper: Extract unified search attributes and category-specific details
 * across dynamic PostgreSQL buyer_categories with zero data loss.
 * @param {string} subType
 * @param {object} profile
 * @param {Array<object>} [cachedCategories]
 * @returns {Promise<object>}
 */
export const extractBuyerProfile = async (subType, profile = {}, cachedCategories = null) => {
  const rawType = String(subType || profile.buyerType || BUYER_TYPES.INDIVIDUAL).trim();

  const activeBuyerCategories =
    Array.isArray(cachedCategories) && cachedCategories.length > 0
      ? cachedCategories
      : await categoryRepository.findAllActiveWithPlans('buyer');

  const lookupKey = String(profile.buyerCategoryId || rawType).trim().toLowerCase();
  let matchedCategory = activeBuyerCategories.find(
    (c) =>
      String(c.id || '').toLowerCase() === lookupKey ||
      String(c.name || '').trim().toLowerCase() === rawType.toLowerCase()
  );

  if (!matchedCategory) {
    matchedCategory = await categoryRepository.findBuyerByIdentifier(profile.buyerCategoryId || rawType);
  }

  const buyerType = matchedCategory?.name || rawType;
  const buyerCategoryName = matchedCategory?.name || buyerType;
  const buyerCategoryId = matchedCategory?.id || null;
  const requiresBusinessName = matchedCategory
    ? matchedCategory.requiresBusinessName !== false
    : buyerType !== BUYER_TYPES.INDIVIDUAL;

  const district = profile.district || null;
  const pinCode = profile.pinCode || profile.pincode || null;
  const address = profile.address || null;

  const onboardingDetails =
    profile.onboardingDetails && typeof profile.onboardingDetails === 'object'
      ? profile.onboardingDetails
      : {};
  const registeredUserName = profile.userName?.trim() || profile.name?.trim() || null;

  let businessName = '';
  const categoryDetails = {
    ...onboardingDetails,
    ...(buyerCategoryId ? { buyerCategoryId, buyerCategoryName } : {}),
  };

  switch (buyerType) {
    case BUYER_TYPES.INDIVIDUAL: {
      businessName = registeredUserName;
      const comms = Array.isArray(profile.individualCommodities)
        ? profile.individualCommodities
        : (profile.commodities || []);

      categoryDetails.individualCommodities = comms;
      categoryDetails.individualVolume = profile.individualVolume || null;
      categoryDetails.individualFrequency = profile.individualFrequency || null;
      categoryDetails.individualPayment = profile.individualPayment || null;
      break;
    }

    case BUYER_TYPES.BUSINESS: {
      businessName = profile.businessName || 'Commercial Agro Business';
      const comms = Array.isArray(profile.businessCommodities)
        ? profile.businessCommodities
        : (profile.commodities || []);

      categoryDetails.businessName = profile.businessName || null;
      categoryDetails.businessConstitution = profile.businessConstitution || profile.constitution || null;
      categoryDetails.businessDesignation = profile.businessDesignation || profile.designation || null;
      categoryDetails.businessCommodities = comms;
      categoryDetails.businessVolume = profile.businessVolume || null;
      categoryDetails.businessPaymentTerms = profile.businessPaymentTerms || profile.paymentTerms || null;
      if (profile.businessIsGst !== undefined) categoryDetails.businessIsGst = profile.businessIsGst;
      if (profile.businessGstin) categoryDetails.businessGstin = profile.businessGstin;
      break;
    }

    case BUYER_TYPES.MANUFACTURER: {
      businessName = profile.mfgCompanyName || profile.companyName || profile.businessName || 'Industrial Agro Manufacturer';

      categoryDetails.mfgCompanyName = profile.mfgCompanyName || null;
      categoryDetails.mfgConstitution = profile.mfgConstitution || profile.constitution || null;
      categoryDetails.mfgDesignation = profile.mfgDesignation || profile.designation || null;
      categoryDetails.mfgCategory = profile.mfgCategory || null;
      categoryDetails.mfgRawMaterials = profile.mfgRawMaterials || null;
      categoryDetails.mfgVolume = profile.mfgVolume || null;
      categoryDetails.mfgPaymentTerms = profile.mfgPaymentTerms || profile.paymentTerms || null;
      if (profile.mfgIsGst !== undefined) categoryDetails.mfgIsGst = profile.mfgIsGst;
      if (profile.mfgGstin) categoryDetails.mfgGstin = profile.mfgGstin;
      break;
    }

    case BUYER_TYPES.FOOD_PROCESSOR: {
      businessName = profile.procBusinessName || profile.businessName || 'Agro Food Processor';

      categoryDetails.procBusinessName = profile.procBusinessName || null;
      categoryDetails.procActivity = profile.procActivity || profile.activity || null;
      categoryDetails.procRawCommodities = profile.procRawCommodities || null;
      categoryDetails.procCapacity = profile.procCapacity || null;
      if (profile.procFssaiNumber || profile.fssaiNumber) {
        categoryDetails.procFssaiNumber = profile.procFssaiNumber || profile.fssaiNumber;
      }
      categoryDetails.procPaymentTerms = profile.procPaymentTerms || profile.paymentTerms || null;
      if (profile.procIsGst !== undefined) categoryDetails.procIsGst = profile.procIsGst;
      if (profile.procGstin) categoryDetails.procGstin = profile.procGstin;
      break;
    }

    case BUYER_TYPES.BAKERY_OR_FOOD_BUSINESS: {
      businessName = profile.bakeryName || profile.businessName || 'Commercial Bakery & Food Business';

      categoryDetails.bakeryName = profile.bakeryName || null;
      categoryDetails.bakeryType = profile.bakeryType || null;
      categoryDetails.bakeryDesignation = profile.bakeryDesignation || null;
      categoryDetails.bakeryIngredients = profile.bakeryIngredients || null;
      categoryDetails.bakeryFrequency = profile.bakeryFrequency || null;
      if (profile.bakeryFssaiNumber || profile.fssaiNumber) {
        categoryDetails.bakeryFssaiNumber = profile.bakeryFssaiNumber || profile.fssaiNumber;
      }
      if (profile.bakeryIsGst !== undefined) categoryDetails.bakeryIsGst = profile.bakeryIsGst;
      if (profile.bakeryGstin) categoryDetails.bakeryGstin = profile.bakeryGstin;
      break;
    }

    case BUYER_TYPES.RESELLER: {
      businessName = profile.resellerShopName || profile.shopName || profile.businessName || 'Wholesale Mandi Merchant';
      const comms = Array.isArray(profile.resellerCategories)
        ? profile.resellerCategories
        : (profile.commodities || []);

      categoryDetails.resellerShopName = profile.resellerShopName || null;
      categoryDetails.resellerType = profile.resellerType || null;
      categoryDetails.resellerCategories = comms;
      categoryDetails.resellerDailyVolume = profile.resellerDailyVolume || null;
      categoryDetails.resellerPaymentPreference = profile.resellerPaymentPreference || null;
      if (profile.resellerIsGst !== undefined) categoryDetails.resellerIsGst = profile.resellerIsGst;
      if (profile.resellerGstin) categoryDetails.resellerGstin = profile.resellerGstin;
      break;
    }

    case BUYER_TYPES.OTHER:
    default: {
      const fallbackComms = Array.isArray(profile.businessCommodities)
        ? profile.businessCommodities
        : Array.isArray(profile.commodities)
          ? profile.commodities
          : [];

      businessName =
        profile.otherOrgName ||
        profile.businessName ||
        profile.companyName ||
        profile.shopName ||
        profile.userName ||
        (buyerType === BUYER_TYPES.OTHER ? 'Institutional Food Buyer' : `${buyerType} Buyer`);

      if (String(profile.otherOrgName || '').trim()) {
        categoryDetails.otherOrgName = String(profile.otherOrgName).trim();
      }
      if (String(profile.otherCategory || '').trim()) {
        categoryDetails.otherCategory = String(profile.otherCategory).trim();
      }
      if (String(profile.otherPurpose || '').trim()) {
        categoryDetails.otherPurpose = String(profile.otherPurpose).trim();
      }
      if (String(profile.otherItemsNeeded || '').trim()) {
        categoryDetails.otherItemsNeeded = String(profile.otherItemsNeeded).trim();
      }
      if (profile.otherIsGst !== undefined && profile.otherIsGst !== null && String(profile.otherIsGst).trim()) {
        categoryDetails.otherIsGst = profile.otherIsGst;
      }
      if (String(profile.otherGstin || '').trim()) {
        categoryDetails.otherGstin = String(profile.otherGstin).trim();
      }
      if (String(profile.businessName || '').trim()) {
        categoryDetails.businessName = String(profile.businessName).trim();
      }
      if (String(profile.businessDesignation || '').trim()) {
        categoryDetails.businessDesignation = String(profile.businessDesignation).trim();
      }
      if (fallbackComms.length > 0) categoryDetails.businessCommodities = fallbackComms;
      if (String(profile.businessVolume || '').trim()) {
        categoryDetails.businessVolume = String(profile.businessVolume).trim();
      }
      if (String(profile.businessPaymentTerms || '').trim()) {
        categoryDetails.businessPaymentTerms = String(profile.businessPaymentTerms).trim();
      }
      if (profile.businessIsGst !== undefined && profile.businessIsGst !== null && String(profile.businessIsGst).trim()) {
        categoryDetails.businessIsGst = profile.businessIsGst;
      }
      if (String(profile.businessGstin || '').trim()) {
        categoryDetails.businessGstin = String(profile.businessGstin).trim();
      }
      break;
    }
  }

  // Persist explicit or dynamic GST / FSSAI fields cleanly inside category_details JSONB
  if (profile.gstin && !categoryDetails.gstin) {
    categoryDetails.gstin = String(profile.gstin).trim();
    if (categoryDetails.isGst === undefined) categoryDetails.isGst = true;
  }
  if (profile.fssaiNumber && !categoryDetails.fssaiNumber) {
    categoryDetails.fssaiNumber = String(profile.fssaiNumber).trim();
  }

  const explicitBusinessName =
    profile.businessName?.trim() ||
    profile.otherOrgName?.trim() ||
    profile.companyName?.trim() ||
    profile.shopName?.trim() ||
    null;
  const dynamicBusinessEntry = Object.entries(onboardingDetails).find(
    ([k, v]) =>
      /name|company|enterprise|shop|stall|org|unit|bakery|entity/i.test(k) &&
      !/user|buyer|category|gst|fssai/i.test(k) &&
      typeof v === 'string' &&
      v.trim()
  );
  const resolvedBusinessName = requiresBusinessName
    ? explicitBusinessName || dynamicBusinessEntry?.[1]?.trim() || businessName || registeredUserName
    : registeredUserName || explicitBusinessName || null;

  const aadhaarNumber =
    String(profile.aadhaarNumber || onboardingDetails.aadhaarNumber || '')
      .replace(/\D/g, '')
      .slice(0, 12) || null;
  const stateVal = profile.state ? String(profile.state).trim() : null;
  delete categoryDetails.aadhaarNumber;
  delete categoryDetails.state;

  return {
    buyerCategoryId,
    buyerType,
    businessName: resolvedBusinessName,
    state: stateVal,
    district: district || 'Not specified',
    pinCode,
    address,
    aadhaarNumber,
    categoryDetails,
  };
};

/**
 * Service: Submit Onboarding Application (Buyer & Seller)
 * @param {object} input
 * @returns {Promise<object>}
 */
export const submitApplicationService = async ({
  applicationId,
  role,
  subType,
  profile = {},
  documents = {},
  account = {},
  status,
  user,
  userId: directUserId,
} = {}) => {
  const userId = user?.id || directUserId;

  if (!userId) {
    const error = new Error('User authentication required. Unverified credentials rejected.');
    error.statusCode = 401;
    throw error;
  }

  const normalizedRole = String(role || account?.activeRole || 'BUYER').trim().toUpperCase();
  const normalizedStatusInput = String(status || '').trim().toUpperCase();
  const isPaymentPending = normalizedStatusInput === 'PAYMENT_PENDING';
  const cleanSubType = String(
    subType || (normalizedRole === 'BUYER' ? BUYER_TYPES.INDIVIDUAL : SELLER_TYPES.FARMER)
  )
    .trim()
    .slice(0, 255);

  const existingRoleApp = await applicationRepository.findLatestByUserIdAndRole(userId, normalizedRole);
  const existingAppStatus = String(existingRoleApp?.overallStatus || '').toUpperCase();
  const isResubmittingSeller =
    normalizedRole === 'SELLER' && !isPaymentPending && normalizedStatusInput !== 'ACTIVE';
  const isAlreadyApprovedSeller =
    normalizedRole === 'SELLER' && existingAppStatus === 'APPROVED' && !isResubmittingSeller;

  const isResubmittingBuyer =
    normalizedRole === 'BUYER' && !isPaymentPending && normalizedStatusInput !== 'ACTIVE';
  const isAlreadyApprovedBuyer =
    normalizedRole === 'BUYER' && existingAppStatus === 'APPROVED' && !isResubmittingBuyer;

  const reusableAppId =
    existingRoleApp &&
    (['PAYMENT_PENDING', 'PENDING_REVIEW', 'DETAILS_REQUIRED', 'REJECTED'].includes(existingAppStatus) ||
      isAlreadyApprovedSeller ||
      isAlreadyApprovedBuyer)
      ? existingRoleApp.id
      : null;
  const finalAppId = String(
    reusableAppId || applicationId || `US_${normalizedRole}_${crypto.randomInt(100000, 999999)}`
  ).trim();
  const now = new Date();

  // 1. Persist Profile snapshot (verification-first: submitting Step 3 marks onboarded=true)
  const pickNonEmptyValues = (obj) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
    return Object.fromEntries(
      Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
  };
  let savedSellerProfile = null;
  let savedBuyerProfile = null;
  let sellerHasPendingOther = false;
  let buyerHasPendingOther = false;
  let mergedProfileSnapshot = profile;
  if (normalizedRole === 'BUYER') {
    const [buyerUserRecord, existingBuyerProfile] = await Promise.all([
      user?.name ? Promise.resolve(user) : userRepository.findById(userId),
      profileRepository.findBuyerByUserId(userId),
    ]);
    const cleanExistingBuyerDistrict =
      existingBuyerProfile?.district && existingBuyerProfile.district !== 'Not specified'
        ? existingBuyerProfile.district
        : '';
    const buyerProfileInput = {
      ...pickNonEmptyValues(existingRoleApp?.profilePayload),
      ...(existingBuyerProfile
        ? {
            ...(existingBuyerProfile.businessName ? { businessName: existingBuyerProfile.businessName } : {}),
            ...(existingBuyerProfile.state ? { state: existingBuyerProfile.state } : {}),
            ...(cleanExistingBuyerDistrict ? { district: cleanExistingBuyerDistrict } : {}),
            ...(existingBuyerProfile.pinCode ? { pinCode: existingBuyerProfile.pinCode } : {}),
            ...(existingBuyerProfile.address ? { address: existingBuyerProfile.address } : {}),
            ...(existingBuyerProfile.aadhaarNumber ? { aadhaarNumber: existingBuyerProfile.aadhaarNumber } : {}),
          }
        : {}),
      ...pickNonEmptyValues(profile),
      userName:
        profile.userName ||
        profile.name ||
        buyerUserRecord?.name ||
        account?.name ||
        null,
    };
    mergedProfileSnapshot = buyerProfileInput;
    const buyerData = await extractBuyerProfile(cleanSubType, buyerProfileInput);
    const preservedBuyerAadhaar =
      String(buyerData.aadhaarNumber || existingBuyerProfile?.aadhaarNumber || '')
        .replace(/\D/g, '')
        .slice(0, 12) || null;
    if (preservedBuyerAadhaar) {
      buyerData.aadhaarNumber = preservedBuyerAadhaar;
    }
    const isStage2BuyerResubmit = Boolean(
      existingBuyerProfile &&
        (existingAppStatus === 'DETAILS_REQUIRED' ||
          existingBuyerProfile?.categoryDetails?.adminStatus === 'Details Required' ||
          ['AWAITING_BUYER_DETAILS', 'STAGE_2_SUBMITTED'].includes(
            String(
              existingBuyerProfile?.categoryDetails?.resolvedCategoryMapping?.stage || ''
            ).toUpperCase()
          ))
    );
    const hasExplicitBuyerAadhaar =
      profile.aadhaarNumber !== undefined &&
      String(profile.aadhaarNumber || '').trim() !== '';
    if (
      (!isStage2BuyerResubmit || hasExplicitBuyerAadhaar) &&
      (!buyerData.aadhaarNumber || !/^\d{12}$/.test(buyerData.aadhaarNumber))
    ) {
      const error = new Error('Please enter a valid 12-digit Aadhaar number.');
      error.statusCode = 400;
      throw error;
    }
    const hasResolvedOtherCategory = Boolean(
      (existingBuyerProfile?.categoryDetails?.resolvedCategoryMapping || isStage2BuyerResubmit) &&
        cleanSubType.toLowerCase() !== 'other' &&
        String(profile.buyerCategoryId || '').trim().toUpperCase() !== 'OTHER'
    );
    buyerHasPendingOther =
      !hasResolvedOtherCategory &&
      (cleanSubType.toLowerCase() === 'other' ||
        String(profile.buyerCategoryId || '').trim().toUpperCase() === 'OTHER' ||
        Boolean(profile.otherCategoryName?.trim()));

    if (buyerHasPendingOther) {
      buyerData.categoryDetails = {
        ...(buyerData.categoryDetails || {}),
        otherCategoryRequest: {
          requestedName:
            profile.otherCategoryName?.trim() ||
            profile.otherCategory?.trim() ||
            profile.otherOrgName?.trim() ||
            'Custom Buyer Classification',
          description:
            profile.otherCategoryDescription?.trim() ||
            profile.otherPurpose?.trim() ||
            '',
        },
      };
    }

    if (existingBuyerProfile?.categoryDetails?.resolvedCategoryMapping) {
      buyerData.categoryDetails = {
        ...buyerData.categoryDetails,
        resolvedCategoryMapping: {
          ...existingBuyerProfile.categoryDetails.resolvedCategoryMapping,
          ...(isResubmittingBuyer ? { stage: 'STAGE_2_SUBMITTED' } : {}),
        },
      };
    }

    if (isResubmittingBuyer) {
      buyerData.categoryDetails = {
        ...(buyerData.categoryDetails || {}),
        adminStatus: 'Pending Review',
      };
    }
    savedBuyerProfile = await profileRepository.upsertBuyer(userId, buyerData);
    if (!isPaymentPending) {
      await userRepository.updateBuyerOnboarding(userId);
    }
    console.log(
      `[APPLICATION] Buyer ${isPaymentPending ? 'draft saved' : 'submitted for verification'} for user: ${userId}`
    );
  } else {
    // SELLER
    const existingSellerProfile = await profileRepository.findSellerByUserId(userId);
    const cleanExistingSellerDistrict =
      existingSellerProfile?.district && existingSellerProfile.district !== 'Not specified'
        ? existingSellerProfile.district
        : '';
    const sellerProfileInput = {
      ...pickNonEmptyValues(existingRoleApp?.profilePayload),
      ...(existingSellerProfile
        ? {
            ...(existingSellerProfile.businessName ? { businessName: existingSellerProfile.businessName } : {}),
            ...(existingSellerProfile.state ? { state: existingSellerProfile.state } : {}),
            ...(cleanExistingSellerDistrict ? { district: cleanExistingSellerDistrict } : {}),
            ...(existingSellerProfile.pinCode ? { pinCode: existingSellerProfile.pinCode } : {}),
            ...(existingSellerProfile.farmAddress ? { farmAddress: existingSellerProfile.farmAddress } : {}),
            ...(existingSellerProfile.aadhaarNumber ? { aadhaarNumber: existingSellerProfile.aadhaarNumber } : {}),
          }
        : {}),
      ...pickNonEmptyValues(profile),
    };
    mergedProfileSnapshot = sellerProfileInput;
    const sellerData = await extractSellerProfile(cleanSubType, sellerProfileInput);
    const preservedSellerAadhaar =
      String(sellerData.aadhaarNumber || existingSellerProfile?.aadhaarNumber || '')
        .replace(/\D/g, '')
        .slice(0, 12) || null;
    if (preservedSellerAadhaar) {
      sellerData.aadhaarNumber = preservedSellerAadhaar;
    }
    const isStage2SellerResubmit = Boolean(
      existingSellerProfile &&
        (existingAppStatus === 'DETAILS_REQUIRED' ||
          existingSellerProfile?.categoryDetails?.adminStatus === 'Details Required' ||
          ['AWAITING_SELLER_DETAILS', 'STAGE_2_SUBMITTED'].includes(
            String(
              existingSellerProfile?.categoryDetails?.resolvedCategoryMapping?.stage || ''
            ).toUpperCase()
          ))
    );
    const hasExplicitSellerAadhaar =
      profile.aadhaarNumber !== undefined &&
      String(profile.aadhaarNumber || '').trim() !== '';
    if (
      (!isStage2SellerResubmit || hasExplicitSellerAadhaar) &&
      (!sellerData.aadhaarNumber || !/^\d{12}$/.test(sellerData.aadhaarNumber))
    ) {
      const error = new Error('Please enter a valid 12-digit Aadhaar number.');
      error.statusCode = 400;
      throw error;
    }
    sellerHasPendingOther = Array.isArray(sellerData.sellerType) && sellerData.sellerType.includes('OTHER');
    if (existingSellerProfile?.categoryDetails?.resolvedCategoryMapping) {
      sellerData.categoryDetails = {
        ...sellerData.categoryDetails,
        resolvedCategoryMapping: {
          ...existingSellerProfile.categoryDetails.resolvedCategoryMapping,
          ...(isResubmittingSeller ? { stage: 'STAGE_2_SUBMITTED' } : {}),
        },
      };
    }
    if (isResubmittingSeller) {
      sellerData.categoryDetails = {
        ...(sellerData.categoryDetails || {}),
        adminStatus: 'Pending Review',
      };
    }
    savedSellerProfile = await profileRepository.upsertSeller(userId, sellerData);
    if (savedSellerProfile?.id) {
      await documentRepository.linkToSellerProfile(userId, savedSellerProfile.id).catch(() => null);
    }
    if (!isPaymentPending) {
      await userRepository.updateSellerOnboarding(userId);
    }
    console.log(
      `[APPLICATION] Seller ${isPaymentPending ? 'draft saved' : 'submitted for verification'} for user: ${userId}`
    );
  }

  let resolvedOverallStatus = isPaymentPending
    ? 'PAYMENT_PENDING'
    : (normalizedRole === 'BUYER' && isAlreadyApprovedBuyer && !buyerHasPendingOther) ||
        (normalizedRole === 'SELLER' && isAlreadyApprovedSeller && !sellerHasPendingOther)
      ? 'APPROVED'
      : 'PENDING_REVIEW';

  const isStage2CompletedSubmission =
    (normalizedRole === 'BUYER' &&
      Boolean(savedBuyerProfile?.categoryDetails?.resolvedCategoryMapping?.stage === 'STAGE_2_SUBMITTED')) ||
    (normalizedRole === 'SELLER' &&
      Boolean(savedSellerProfile?.categoryDetails?.resolvedCategoryMapping?.stage === 'STAGE_2_SUBMITTED'));

  const resolvedAdminComments = isPaymentPending
    ? 'Onboarding details saved. Awaiting submission.'
    : resolvedOverallStatus === 'APPROVED'
      ? normalizedRole === 'BUYER'
        ? 'Buyer profile verified by Admin.'
        : 'Seller profile verified by Admin.'
      : sellerHasPendingOther || buyerHasPendingOther
        ? 'Custom classification request submitted. Waiting for Admin review before payment request.'
        : isStage2CompletedSubmission
          ? 'Category compliance details and documents submitted. Waiting for final Admin approval before payment.'
          : 'Application submitted. Waiting for Admin verification before payment request.';

  // 2. Persist Application Record with Full Profile Audit Snapshot (never overwrites non-empty fields with blanks)
  const savedApp = await applicationRepository.upsert(finalAppId, {
    userId,
    role: normalizedRole,
    subType: cleanSubType,
    profilePayload: mergedProfileSnapshot,
    documents,
    overallStatus: resolvedOverallStatus,
    adminComments: resolvedAdminComments,
    submittedAt: now,
    updatedAt: now,
  });

  // 3. Persist dedicated category_requests row when Seller or Buyer chooses "Other"
  if (normalizedRole === 'SELLER' && sellerHasPendingOther && !isPaymentPending) {
    const otherMeta = savedSellerProfile?.categoryDetails?.otherCategoryRequest || {};
    await categoryRequestRepository.upsertPendingRequest({
      userId,
      sellerProfileId: savedSellerProfile?.id || null,
      applicationId: savedApp?.id || finalAppId,
      requestedName:
        otherMeta.requestedName ||
        profile.otherCategoryName?.trim() ||
        profile.otherSellerName?.trim() ||
        'Custom Classification',
      description:
        otherMeta.description ||
        profile.otherCategoryDescription?.trim() ||
        profile.otherActivity?.trim() ||
        '',
      businessContext: {
        role: 'SELLER',
        businessName: savedSellerProfile?.businessName || profile.businessName || null,
        district: savedSellerProfile?.district || profile.district || null,
        selectedCategories: profile.selectedCategories || profile.selectedSellerTypes || cleanSubType,
      },
    });
  } else if (normalizedRole === 'BUYER' && buyerHasPendingOther && !isPaymentPending) {
    const otherMeta = savedBuyerProfile?.categoryDetails?.otherCategoryRequest || {};
    await categoryRequestRepository.upsertPendingRequest({
      userId,
      sellerProfileId: null,
      applicationId: savedApp?.id || finalAppId,
      requestedName:
        otherMeta.requestedName ||
        profile.otherCategoryName?.trim() ||
        profile.otherCategory?.trim() ||
        profile.otherOrgName?.trim() ||
        'Custom Buyer Classification',
      description:
        otherMeta.description ||
        profile.otherCategoryDescription?.trim() ||
        profile.otherPurpose?.trim() ||
        '',
      businessContext: {
        role: 'BUYER',
        buyerProfileId: savedBuyerProfile?.id || null,
        businessName: savedBuyerProfile?.businessName || profile.businessName || profile.otherOrgName || null,
        district: savedBuyerProfile?.district || profile.district || null,
        selectedCategories: cleanSubType,
      },
    });
  }

  if (!isPaymentPending) {
    const botEnabled = await autoBotService.isAutoApprovalBotEnabled().catch(() => false);
    if (botEnabled) {
      const botRes = await autoBotService.evaluateAndProcessApplication(userId, normalizedRole).catch(() => null);
      if (botRes?.decision === 'APPROVED') resolvedOverallStatus = 'APPROVED';
      else if (botRes?.decision === 'REJECTED') resolvedOverallStatus = 'REJECTED';
    }
  }

  return {
    success: true,
    message: isPaymentPending
      ? 'Onboarding details saved cleanly. Complete payment to activate.'
      : 'Application submitted successfully.',
    applicationId: finalAppId,
    data: {
      applicationId: finalAppId,
      role: normalizedRole,
      subType: cleanSubType,
      overallStatus: resolvedOverallStatus,
      submittedAt: savedApp.submittedAt,
    },
  };
};

/**
 * Service: Check Application Status
 * @param {object} input
 * @returns {Promise<object>}
 */
export const getApplicationStatusService = async ({ applicationId, user } = {}) => {
  const userId = user?.id;
  let app = null;

  if (applicationId) {
    const found = await applicationRepository.findById(applicationId);
    if (found && (!userId || found.userId === userId)) {
      app = found;
    }
  }

  if (!app && userId) {
    app =
      (await applicationRepository.findLatestByUserIdAndRole(userId, 'SELLER')) ||
      (await applicationRepository.findLatestByUserId(userId));
  }

  if (app) {
    const appUpperStatus = String(app.overallStatus || '').toUpperCase();
    if (['PENDING_REVIEW', 'SUBMITTED', 'UNDER_REVIEW', 'PENDING', 'PAYMENT_PENDING'].includes(appUpperStatus)) {
      const botEnabled = await autoBotService.isAutoApprovalBotEnabled().catch(() => false);
      if (botEnabled) {
        const botRes = await autoBotService.evaluateAndProcessApplication(app.userId, app.role).catch(() => null);
        if (botRes?.decision === 'APPROVED') {
          app = (await applicationRepository.findById(app.id)) || { ...app, overallStatus: 'APPROVED' };
        }
      }
    }

    const [userRecord, sellerWithCategories, buyerProfileRecord, allBuyerCats, latestCategoryRequest] = await Promise.all([
      userRepository.findById(app.userId),
      app.role === 'SELLER' ? profileRepository.findSellerWithCategories(app.userId) : Promise.resolve(null),
      app.role === 'BUYER' ? profileRepository.findBuyerByUserId(app.userId) : Promise.resolve(null),
      app.role === 'BUYER' ? categoryRepository.findAllActiveWithPlans('buyer').catch(() => []) : Promise.resolve([]),
      categoryRequestRepository.findLatestByUserId(app.userId, app.role),
    ]);
    const matchedBuyerCategory =
      app.role === 'BUYER' && buyerProfileRecord
        ? allBuyerCats.find(
            (c) =>
              (buyerProfileRecord.buyerCategoryId && c.id === buyerProfileRecord.buyerCategoryId) ||
              String(c.name || '').trim().toLowerCase() ===
                String(buyerProfileRecord.buyerType || '').trim().toLowerCase()
          ) || null
        : null;
    const verifiedDocuments =
      app.role === 'SELLER'
        ? await documentRepository.findBySellerProfileOrUserId(sellerWithCategories?.id || null, app.userId)
        : await documentRepository.findByUserId(app.userId);

    const sellerState =
      app.role === 'SELLER'
        ? await profileRepository.getSellerApprovalState(app.userId, userRecord)
        : { sellerApproved: true, sellerStatus: 'Approved' };
    const buyerState =
      app.role === 'BUYER'
        ? await profileRepository.getBuyerApprovalState(app.userId, userRecord)
        : { buyerApproved: false, buyerStatus: null };

    const payableAmount =
      app.role === 'SELLER' && sellerWithCategories?.connectedCategories?.length > 0
        ? Math.round(
            sellerWithCategories.connectedCategories.reduce(
              (sum, c) => sum + (Number(c.priceInPaise) || 36500),
              0
            ) / 100
          )
        : 365;

    const appRoleLower = String(app.role || 'SELLER').toLowerCase();
    return {
      success: true,
      application: {
        ...app,
        verifiedDocuments: verifiedDocuments || [],
        categoryRequest: latestCategoryRequest || null,
      },
      data: {
        applicationId: app.id,
        role: appRoleLower,
        overallStatus: app.overallStatus || 'PENDING_REVIEW',
        submissionDate: app.submittedAt || app.updatedAt,
        adminComments: app.adminComments,
        sellerStatus: sellerState?.sellerStatus || app.overallStatus,
        sellerApproved: Boolean(sellerState?.sellerApproved),
        sellerPaid: Boolean(userRecord?.sellerPaid),
        buyerStatus: buyerState?.buyerStatus || app.overallStatus,
        buyerApproved: Boolean(buyerState?.buyerApproved),
        buyerPaid: Boolean(userRecord?.buyerPaid),
        buyerType: buyerProfileRecord?.buyerType || app.subType,
        buyerCategoryId: buyerProfileRecord?.buyerCategoryId || null,
        payableAmount,
        categoryRequest: latestCategoryRequest || null,
        resolvedCategoryMapping:
          app.role === 'SELLER'
            ? sellerWithCategories?.categoryDetails?.resolvedCategoryMapping || null
            : buyerProfileRecord?.categoryDetails?.resolvedCategoryMapping || null,
        connectedCategories:
          app.role === 'SELLER'
            ? sellerWithCategories?.connectedCategories || []
            : matchedBuyerCategory
              ? [matchedBuyerCategory]
              : [],
        documentStatus: (verifiedDocuments || []).length > 0 ? 'VERIFIED_UPLOAD' : 'PENDING_REVIEW',
        payload: {
          role: app.role,
          sellerType: app.subType,
          buyerType: app.role === 'BUYER' ? app.subType : undefined,
        },
        verifiedDocuments: verifiedDocuments || [],
      },
    };
  }

  return {
    success: true,
    application: null,
    data: null,
    message: 'No active application found.',
  };
};
