import crypto from 'node:crypto';
import { eq, desc, and, or, inArray, isNull, ne, sql } from 'drizzle-orm';
import { db } from '../config/db.js';
import {
  buyerProfiles,
  sellerProfiles,
  users,
  applications,
  documents,
  productCategories,
  membershipPlans,
  sellerCategoryAccess,
  buyerSellerAccess,
} from '../models/schema.js';

/**
 * Repository: Profile Data Access Layer
 * Encapsulates all database operations on 'buyer_profiles' and 'seller_profiles' tables.
 */

let aadhaarColsEnsured = false;
const ensureAadhaarColumns = async () => {
  if (aadhaarColsEnsured) return;
  try {
    await db.execute(sql`
      ALTER TABLE public.buyer_profiles ADD COLUMN IF NOT EXISTS aadhaar_number VARCHAR(20);
      ALTER TABLE public.seller_profiles ADD COLUMN IF NOT EXISTS aadhaar_number VARCHAR(20);
      ALTER TABLE public.buyer_profiles ADD COLUMN IF NOT EXISTS state VARCHAR(100);
      ALTER TABLE public.seller_profiles ADD COLUMN IF NOT EXISTS state VARCHAR(100);
      ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS seller_profile_id VARCHAR(64) REFERENCES public.seller_profiles(id) ON DELETE SET NULL;
    `);
    aadhaarColsEnsured = true;
  } catch {
    // ignore if already exists or insufficient DDL privileges
  }
};

/**
 * Find buyer profile by user ID
 * @param {string} userId
 * @returns {Promise<object|null>}
 */
export const findBuyerByUserId = async (userId) => {
  await ensureAadhaarColumns();
  const [profile] = await db
    .select()
    .from(buyerProfiles)
    .where(eq(buyerProfiles.userId, userId))
    .limit(1);
  return profile || null;
};

const stripCoreProfileDuplicates = (categoryDetails) => {
  if (!categoryDetails || typeof categoryDetails !== 'object' || Array.isArray(categoryDetails)) {
    return categoryDetails || {};
  }
  const { aadhaarNumber, state, ...cleaned } = categoryDetails;
  return cleaned;
};

/**
 * Upsert buyer profile (creates if not existing, updates if already present)
 * @param {string} userId
 * @param {object} buyerData
 * @returns {Promise<object>}
 */
export const upsertBuyer = async (userId, buyerData) => {
  const existing = await findBuyerByUserId(userId);
  const now = new Date();
  const {
    city,
    isGst,
    gstin,
    fssaiNumber,
    targetCommodities,
    procurementVolume,
    ...rest
  } = buyerData || {};
  const complianceUpdates = {};
  if (gstin !== undefined && String(gstin || '').trim()) {
    complianceUpdates.gstin = String(gstin).trim();
    complianceUpdates.isGst = true;
  } else if (isGst === true) {
    complianceUpdates.isGst = true;
  }
  if (fssaiNumber !== undefined && String(fssaiNumber || '').trim()) {
    complianceUpdates.fssaiNumber = String(fssaiNumber).trim();
  }
  if (targetCommodities !== undefined && String(targetCommodities || '').trim()) {
    complianceUpdates.targetCommodities = String(targetCommodities).trim();
  }
  if (procurementVolume !== undefined && String(procurementVolume || '').trim()) {
    complianceUpdates.procurementVolume = String(procurementVolume).trim();
  }
  const cleanNullEntries = (obj) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj || {};
    return Object.fromEntries(
      Object.entries(obj).filter(([, v]) => {
        if (v === null || v === undefined || v === '') return false;
        if (Array.isArray(v) && v.length === 0) return false;
        return true;
      })
    );
  };
  const mergedCategoryDetails = cleanNullEntries(
    stripCoreProfileDuplicates({
      ...(existing?.categoryDetails || {}),
      ...(rest.categoryDetails || {}),
      ...complianceUpdates,
    })
  );
  const sanitizedBuyerData = {
    ...rest,
    categoryDetails: mergedCategoryDetails,
  };

  if (existing) {
    const [updated] = await db
      .update(buyerProfiles)
      .set({
        ...sanitizedBuyerData,
        updatedAt: now,
      })
      .where(eq(buyerProfiles.userId, userId))
      .returning();
    return updated;
  }

  const profileId = sanitizedBuyerData.id || `BP_${crypto.randomInt(100000, 999999)}`;
  const [created] = await db
    .insert(buyerProfiles)
    .values({
      id: profileId,
      userId,
      ...sanitizedBuyerData,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return created;
};

/**
 * Find seller profile by user ID
 * @param {string} userId
 * @returns {Promise<object|null>}
 */
export const findSellerByUserId = async (userId) => {
  await ensureAadhaarColumns();
  const [profile] = await db
    .select()
    .from(sellerProfiles)
    .where(eq(sellerProfiles.userId, userId))
    .limit(1);
  return profile || null;
};

/**
 * Find seller profile by primary ID (or USR_<prefix> synthetic fallback ID)
 * @param {string} id
 * @returns {Promise<object|null>}
 */
export const findSellerById = async (id) => {
  const cleanId = String(id || '').replace(/[<>]/g, '').trim();
  if (!cleanId) return null;

  if (cleanId.startsWith('USR_')) {
    const prefix = cleanId.replace('USR_', '').toLowerCase();
    const allUsers = await db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(or(eq(users.sellerOnboarded, true), eq(users.sellerPaid, true)));
    const matchedUser = allUsers.find(
      (u) => u.id.replace('usr_', '').slice(0, 8).toLowerCase() === prefix
    );
    if (matchedUser) {
      return await findSellerByUserId(matchedUser.id);
    }
    return null;
  }

  const [profile] = await db
    .select()
    .from(sellerProfiles)
    .where(eq(sellerProfiles.id, cleanId))
    .limit(1);
  return profile || null;
};

/**
 * Find seller profile by user ID joined with unlocked product_categories & membership_plans
 * @param {string} userId
 * @returns {Promise<object|null>}
 */
export const findSellerWithCategories = async (userId) => {
  const profile = await findSellerByUserId(userId);
  if (!profile) return null;

  // Prefer authoritative unlocked categories from seller_category_access
  let connectedCategories = await db
    .select({
      id: productCategories.id,
      name: productCategories.name,
      description: productCategories.description,
      planId: productCategories.planId,
      subcategories: productCategories.subcategories,
      requiredDocuments: productCategories.requiredDocuments,
      onboardingSchema: productCategories.onboardingSchema,
      planName: membershipPlans.name,
      priceInPaise: membershipPlans.priceInPaise,
      currency: membershipPlans.currency,
      durationDays: membershipPlans.durationDays,
    })
    .from(sellerCategoryAccess)
    .innerJoin(productCategories, eq(sellerCategoryAccess.categoryId, productCategories.id))
    .leftJoin(membershipPlans, eq(productCategories.planId, membershipPlans.id))
    .where(and(eq(sellerCategoryAccess.userId, userId), eq(sellerCategoryAccess.status, 'ACTIVE')));

  // Fallback: resolve from profile.sellerType if payment hasn't created access rows yet
  if (connectedCategories.length === 0) {
    const rawCats = Array.isArray(profile.sellerType)
      ? profile.sellerType
      : typeof profile.sellerType === 'string'
        ? profile.sellerType.replace(/[{}]/g, '').split(',').map((s) => s.trim()).filter(Boolean)
        : [];

    if (rawCats.length > 0) {
      connectedCategories = await db
        .select({
          id: productCategories.id,
          name: productCategories.name,
          description: productCategories.description,
          planId: productCategories.planId,
          subcategories: productCategories.subcategories,
          requiredDocuments: productCategories.requiredDocuments,
          onboardingSchema: productCategories.onboardingSchema,
          planName: membershipPlans.name,
          priceInPaise: membershipPlans.priceInPaise,
          currency: membershipPlans.currency,
          durationDays: membershipPlans.durationDays,
        })
        .from(productCategories)
        .leftJoin(membershipPlans, eq(productCategories.planId, membershipPlans.id))
        .where(
          or(
            inArray(productCategories.id, rawCats),
            inArray(productCategories.name, rawCats)
          )
        );
    }
  }

  return {
    ...profile,
    connectedCategories,
  };
};

/**
 * Upsert seller profile (creates if not existing, updates if already present)
 * @param {string} userId
 * @param {object} sellerData
 * @returns {Promise<object>}
 */
export const upsertSeller = async (userId, sellerData) => {
  const existing = await findSellerByUserId(userId);
  const now = new Date();

  const { primaryProducts, capacity, isGst, gstin, fssaiNumber, village, ...rest } = sellerData || {};
  const normalizedSellerType = Array.isArray(rest.sellerType)
    ? rest.sellerType
    : rest.sellerType
      ? String(rest.sellerType)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      : ['Farmer'];

  const sanitizedData = {
    ...rest,
    sellerType: normalizedSellerType,
    categoryDetails: stripCoreProfileDuplicates({
      ...(existing?.categoryDetails || {}),
      ...(rest.categoryDetails || {}),
      ...(primaryProducts ? { productsOffered: primaryProducts } : {}),
      ...(capacity ? { capacity } : {}),
    }),
  };

  let savedProfile;
  if (existing) {
    const [updated] = await db
      .update(sellerProfiles)
      .set({
        ...sanitizedData,
        updatedAt: now,
      })
      .where(eq(sellerProfiles.userId, userId))
      .returning();
    savedProfile = updated;
  } else {
    const profileId = sanitizedData.id || `SP_${crypto.randomInt(100000, 999999)}`;
    const [created] = await db
      .insert(sellerProfiles)
      .values({
        id: profileId,
        userId,
        ...sanitizedData,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    savedProfile = created;
  }

  if (savedProfile?.id) {
    await db
      .update(documents)
      .set({ sellerProfileId: savedProfile.id, updatedAt: now })
      .where(
        and(
          eq(documents.userId, userId),
          or(isNull(documents.sellerProfileId), ne(documents.sellerProfileId, savedProfile.id))
        )
      )
      .catch(() => null);
  }

  return savedProfile;
};

/**
 * Fetch all buyer profiles joined with user details (name, email, mobile from users table)
 * and seller profiles joined with user details as well.
 * @returns {Promise<{ buyers: Array<object>, sellers: Array<object> }>}
 */
export const findAllBuyersWithUserDetails = async () => {
  const [
    buyers,
    sellers,
    onboardedBuyerUsers,
    buyerAccessRows,
    buyerApps,
    uploadedDocs,
  ] = await Promise.all([
    db
      .select({
        id: buyerProfiles.id,
        userId: buyerProfiles.userId,
        buyerType: buyerProfiles.buyerType,
        businessName: buyerProfiles.businessName,
        state: buyerProfiles.state,
        district: buyerProfiles.district,
        pinCode: buyerProfiles.pinCode,
        address: buyerProfiles.address,
        aadhaarNumber: buyerProfiles.aadhaarNumber,
        categoryDetails: buyerProfiles.categoryDetails,
        sellerSlotsLimit: buyerProfiles.sellerSlotsLimit,
        planExpiresAt: buyerProfiles.planExpiresAt,
        createdAt: buyerProfiles.createdAt,
        updatedAt: buyerProfiles.updatedAt,
        userName: users.name,
        userEmail: users.email,
        userMobile: users.mobile,
        userRole: users.role,
        userIsVerified: users.isVerified,
        userCreatedAt: users.createdAt,
        buyerOnboarded: users.buyerOnboarded,
        buyerPaid: users.buyerPaid,
      })
      .from(buyerProfiles)
      .leftJoin(users, eq(buyerProfiles.userId, users.id))
      .orderBy(desc(buyerProfiles.createdAt)),

    db
      .select({
        id: sellerProfiles.id,
        userId: sellerProfiles.userId,
        sellerType: sellerProfiles.sellerType,
        businessName: sellerProfiles.businessName,
        state: sellerProfiles.state,
        district: sellerProfiles.district,
        pinCode: sellerProfiles.pinCode,
        farmAddress: sellerProfiles.farmAddress,
        aadhaarNumber: sellerProfiles.aadhaarNumber,
        categoryDetails: sellerProfiles.categoryDetails,
        createdAt: sellerProfiles.createdAt,
        updatedAt: sellerProfiles.updatedAt,
        userName: users.name,
        userEmail: users.email,
        userMobile: users.mobile,
        userRole: users.role,
        buyerOnboarded: users.buyerOnboarded,
      })
      .from(sellerProfiles)
      .leftJoin(users, eq(sellerProfiles.userId, users.id))
      .orderBy(desc(sellerProfiles.createdAt)),

    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        mobile: users.mobile,
        role: users.role,
        buyerOnboarded: users.buyerOnboarded,
        buyerPaid: users.buyerPaid,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(or(eq(users.buyerOnboarded, true), eq(users.buyerPaid, true)))
      .orderBy(desc(users.createdAt)),

    db
      .select({
        buyerId: buyerSellerAccess.buyerId,
        sellerId: buyerSellerAccess.sellerId,
        createdAt: buyerSellerAccess.createdAt,
      })
      .from(buyerSellerAccess)
      .catch(() => []),

    db
      .select({
        id: applications.id,
        userId: applications.userId,
        subType: applications.subType,
        profilePayload: applications.profilePayload,
        adminComments: applications.adminComments,
        overallStatus: applications.overallStatus,
        documents: applications.documents,
        submittedAt: applications.submittedAt,
        updatedAt: applications.updatedAt,
      })
      .from(applications)
      .where(eq(applications.role, 'BUYER'))
      .orderBy(desc(applications.submittedAt))
      .catch(() => []),

    db
      .select({
        id: documents.id,
        userId: documents.userId,
        sellerProfileId: documents.sellerProfileId,
        documentType: documents.documentType,
        fileName: documents.fileName,
        fileUrl: documents.fileUrl,
        storagePath: documents.storagePath,
        mimeType: documents.mimeType,
        fileSize: documents.fileSize,
        status: documents.status,
        createdAt: documents.createdAt,
      })
      .from(documents)
      .orderBy(desc(documents.createdAt))
      .catch(() => []),
  ]);

  return { buyers, sellers, onboardedBuyerUsers, buyerAccessRows, buyerApps, uploadedDocs };
};

/**
 * Find buyer profile by profile ID
 * @param {string} id
 * @returns {Promise<object|null>}
 */
export const findBuyerById = async (id) => {
  const [profile] = await db
    .select()
    .from(buyerProfiles)
    .where(eq(buyerProfiles.id, id))
    .limit(1);
  return profile || null;
};

/**
 * Update buyer profile by profile ID (and optionally status in categoryDetails & application)
 * @param {string} id
 * @param {object} updateData
 * @returns {Promise<object|null>}
 */
export const updateBuyerById = async (id, updateData = {}) => {
  const cleanId = String(id || '').trim();
  const [existing] = await db
    .select()
    .from(buyerProfiles)
    .where(or(eq(buyerProfiles.id, cleanId), eq(buyerProfiles.userId, cleanId)))
    .limit(1);

  if (!existing) return null;

  const { status, comments, adminComments, ...profileFields } = updateData;
  const now = new Date();
  const nextDetails = {
    ...(existing.categoryDetails || {}),
    ...(profileFields.categoryDetails || {}),
  };

  if (status) {
    nextDetails.adminStatus = status;
    if (status === 'Approved' && nextDetails.resolvedCategoryMapping) {
      nextDetails.resolvedCategoryMapping = {
        ...nextDetails.resolvedCategoryMapping,
        stage: 'FINAL_APPROVED',
      };
    }
  }

  const updatePayload = {
    ...(profileFields.buyerType !== undefined ? { buyerType: profileFields.buyerType } : {}),
    ...(profileFields.buyerCategoryId !== undefined ? { buyerCategoryId: profileFields.buyerCategoryId } : {}),
    ...(profileFields.businessName !== undefined ? { businessName: profileFields.businessName } : {}),
    ...(profileFields.district !== undefined ? { district: profileFields.district } : {}),
    ...(profileFields.state !== undefined ? { state: profileFields.state } : {}),
    ...(profileFields.pinCode !== undefined ? { pinCode: profileFields.pinCode } : {}),
    ...(profileFields.address !== undefined ? { address: profileFields.address } : {}),
    categoryDetails: nextDetails,
    updatedAt: now,
  };

  const [updated] = await db
    .update(buyerProfiles)
    .set(updatePayload)
    .where(eq(buyerProfiles.id, existing.id))
    .returning();

  if (status && existing.userId) {
    const normalizedAppStatus =
      status === 'Approved'
        ? 'APPROVED'
        : status === 'Details Required'
          ? 'DETAILS_REQUIRED'
          : status === 'Rejected'
            ? 'REJECTED'
            : status === 'Suspended'
              ? 'SUSPENDED'
              : 'PENDING_REVIEW';

    const existingApps = await db
      .select({ id: applications.id })
      .from(applications)
      .where(and(eq(applications.userId, existing.userId), eq(applications.role, 'BUYER')))
      .limit(1);

    const resolvedAdminComments =
      comments ||
      adminComments ||
      (status === 'Approved'
        ? 'Buyer profile verified & approved by Admin. Please complete activation payment to access the marketplace.'
        : status === 'Rejected'
          ? 'Buyer application declined by Admin.'
          : status === 'Suspended'
            ? 'Buyer account suspended by Admin.'
            : `Buyer status updated to ${status} by Admin.`);

    if (existingApps.length > 0) {
      await db
        .update(applications)
        .set({
          overallStatus: normalizedAppStatus,
          adminComments: resolvedAdminComments,
          updatedAt: now,
        })
        .where(and(eq(applications.userId, existing.userId), eq(applications.role, 'BUYER')));
    } else {
      await db.insert(applications).values({
        id: `US_BUYER_${crypto.randomInt(100000, 999999)}`,
        userId: existing.userId,
        role: 'BUYER',
        subType: updated?.buyerType || 'Individual',
        profilePayload: {},
        documents: {},
        overallStatus: normalizedAppStatus,
        adminComments: resolvedAdminComments,
        submittedAt: now,
        updatedAt: now,
      });
    }
  }

  return updated || null;
};

/**
 * Fetch all seller profiles joined with user details (name, email, mobile from users table)
 * and latest seller applications for status & submitted certificates.
 * @returns {Promise<{ sellers: Array<object>, sellerApps: Array<object> }>}
 */
export const findAllSellersWithUserDetails = async () => {
  const [sellers, sellerApps, onboardedSellerUsers, uploadedDocs] = await Promise.all([
    db
      .select({
        id: sellerProfiles.id,
        userId: sellerProfiles.userId,
        sellerType: sellerProfiles.sellerType,
        businessName: sellerProfiles.businessName,
        state: sellerProfiles.state,
        district: sellerProfiles.district,
        pinCode: sellerProfiles.pinCode,
        farmAddress: sellerProfiles.farmAddress,
        aadhaarNumber: sellerProfiles.aadhaarNumber,
        categoryDetails: sellerProfiles.categoryDetails,
        createdAt: sellerProfiles.createdAt,
        updatedAt: sellerProfiles.updatedAt,
        userName: users.name,
        userEmail: users.email,
        userMobile: users.mobile,
        userRole: users.role,
        userIsVerified: users.isVerified,
        userCreatedAt: users.createdAt,
        sellerOnboarded: users.sellerOnboarded,
        sellerPaid: users.sellerPaid,
      })
      .from(sellerProfiles)
      .leftJoin(users, eq(sellerProfiles.userId, users.id))
      .orderBy(desc(sellerProfiles.createdAt)),

    db
      .select({
        id: applications.id,
        userId: applications.userId,
        subType: applications.subType,
        profilePayload: applications.profilePayload,
        adminComments: applications.adminComments,
        overallStatus: applications.overallStatus,
        documents: applications.documents,
        submittedAt: applications.submittedAt,
        updatedAt: applications.updatedAt,
      })
      .from(applications)
      .where(eq(applications.role, 'SELLER'))
      .orderBy(desc(applications.submittedAt)),

    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        mobile: users.mobile,
        role: users.role,
        isVerified: users.isVerified,
        sellerOnboarded: users.sellerOnboarded,
        sellerPaid: users.sellerPaid,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(or(eq(users.sellerOnboarded, true), eq(users.sellerPaid, true)))
      .orderBy(desc(users.createdAt)),

    db
      .select({
        id: documents.id,
        userId: documents.userId,
        sellerProfileId: documents.sellerProfileId,
        documentType: documents.documentType,
        fileName: documents.fileName,
        fileUrl: documents.fileUrl,
        storagePath: documents.storagePath,
        mimeType: documents.mimeType,
        fileSize: documents.fileSize,
        status: documents.status,
        createdAt: documents.createdAt,
      })
      .from(documents)
      .orderBy(desc(documents.createdAt)),
  ]);

  return { sellers, sellerApps, onboardedSellerUsers, uploadedDocs };
};

/**
 * Update seller profile by profile ID (and optionally status in categoryDetails & application)
 * @param {string} id
 * @param {object} updateData
 * @returns {Promise<object|null>}
 */
export const updateSellerById = async (id, updateData = {}) => {
  let existing = null;
  const cleanId = String(id || '').trim();

  if (cleanId.startsWith('USR_')) {
    const prefix = cleanId.replace(/^USR_/, '').toLowerCase();
    const allUsers = await db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(or(eq(users.sellerOnboarded, true), eq(users.sellerPaid, true)));
    const matchedUser = allUsers.find(
      (u) => u.id.replace('usr_', '').slice(0, 8).toLowerCase() === prefix
    );
    if (matchedUser) {
      const existingProfile = await findSellerByUserId(matchedUser.id);
      if (existingProfile) {
        existing = existingProfile;
      } else {
        const created = await upsertSeller(matchedUser.id, {
          businessName: updateData.businessName || matchedUser.name || 'Registered Cultivator',
          district: updateData.district || 'Tamil Nadu',
          sellerType: ['Farmer'],
          categoryDetails: {
            ...(updateData.status ? { adminStatus: updateData.status } : {}),
          },
        });
        existing = created;
      }
    }
  } else {
    const [found] = await db
      .select({
        id: sellerProfiles.id,
        userId: sellerProfiles.userId,
        categoryDetails: sellerProfiles.categoryDetails,
      })
      .from(sellerProfiles)
      .where(or(eq(sellerProfiles.id, cleanId), eq(sellerProfiles.userId, cleanId)))
      .limit(1);
    existing = found || null;
  }

  if (!existing) return null;

  const { status, productsOffered, address, ...profileFields } = updateData;
  const now = new Date();
  const nextDetails = {
    ...(existing.categoryDetails || {}),
    ...(profileFields.categoryDetails || {}),
  };

  if (status) {
    nextDetails.adminStatus = status;
    if (status === 'Approved' && nextDetails.resolvedCategoryMapping) {
      nextDetails.resolvedCategoryMapping = {
        ...nextDetails.resolvedCategoryMapping,
        stage: 'FINAL_APPROVED',
      };
    }
  }
  if (productsOffered !== undefined) {
    nextDetails.productsOffered = productsOffered;
  }

  const updatePayload = {
    ...(profileFields.businessName !== undefined ? { businessName: profileFields.businessName } : {}),
    ...(profileFields.district !== undefined ? { district: profileFields.district } : {}),
    ...(profileFields.pinCode !== undefined ? { pinCode: profileFields.pinCode } : {}),
    ...(address !== undefined ? { farmAddress: address } : {}),
    ...(profileFields.farmAddress !== undefined ? { farmAddress: profileFields.farmAddress } : {}),
    ...(profileFields.sellerType !== undefined
      ? {
        sellerType: Array.isArray(profileFields.sellerType)
          ? profileFields.sellerType
          : [String(profileFields.sellerType)],
      }
      : {}),
    categoryDetails: nextDetails,
    updatedAt: now,
  };

  const [updated] = await db
    .update(sellerProfiles)
    .set(updatePayload)
    .where(eq(sellerProfiles.id, existing.id))
    .returning({
      id: sellerProfiles.id,
      userId: sellerProfiles.userId,
      sellerType: sellerProfiles.sellerType,
      businessName: sellerProfiles.businessName,
      state: sellerProfiles.state,
      district: sellerProfiles.district,
      pinCode: sellerProfiles.pinCode,
      farmAddress: sellerProfiles.farmAddress,
      aadhaarNumber: sellerProfiles.aadhaarNumber,
      categoryDetails: sellerProfiles.categoryDetails,
      updatedAt: sellerProfiles.updatedAt,
    });

  // Also sync status to latest SELLER application if status was provided
  if (status && existing.userId) {
    const normalizedAppStatus =
      status === 'Approved'
        ? 'APPROVED'
        : status === 'Details Required'
          ? 'DETAILS_REQUIRED'
          : status === 'Rejected'
            ? 'REJECTED'
            : status === 'Suspended'
              ? 'SUSPENDED'
              : 'PENDING_REVIEW';

    const existingApps = await db
      .select({ id: applications.id })
      .from(applications)
      .where(
        and(
          eq(applications.userId, existing.userId),
          eq(applications.role, 'SELLER')
        )
      )
      .limit(1);

    if (existingApps.length > 0) {
      const resolvedAdminComments =
        updateData?.comments ||
        updateData?.adminComments ||
        (status === 'Approved'
          ? 'Profile verified & approved by Admin. Please complete activation payment to access your Seller Dashboard.'
          : status === 'Details Required'
            ? 'Category configured by Admin. Please complete the category compliance questions and required documents, then resubmit for final approval.'
            : status === 'Rejected'
              ? 'Seller application declined by Admin.'
              : status === 'Suspended'
                ? 'Seller account suspended by Admin.'
                : `Seller status updated to ${status} by Admin.`);
      await db
        .update(applications)
        .set({
          overallStatus: normalizedAppStatus,
          adminComments: resolvedAdminComments,
          updatedAt: now,
        })
        .where(
          and(
            eq(applications.userId, existing.userId),
            eq(applications.role, 'SELLER')
          )
        );
    } else {
      await db.insert(applications).values({
        id: `US_SELLER_${crypto.randomInt(100000, 999999)}`,
        userId: existing.userId,
        role: 'SELLER',
        subType: 'Farmer',
        profilePayload: {},
        documents: {},
        overallStatus: normalizedAppStatus,
        adminComments: `Seller status updated to ${status} by Admin.`,
        submittedAt: now,
        updatedAt: now,
      });
    }
  }

  return updated || null;
};

/**
 * Resolve authoritative seller onboarding & Admin approval status for a userId.
 * Returns { hasSellerProfile, sellerApproved, sellerStatus }.
 * A seller is approved ONLY if Admin set status to Approved / APPROVED.
 * @param {string} userId
 * @param {object} [userRecord]
 */
export const getSellerApprovalState = async (userId, userRecord = null) => {
  const [sellerProfile, sellerAppRows] = await Promise.all([
    findSellerByUserId(userId),
    db
      .select({
        id: applications.id,
        overallStatus: applications.overallStatus,
      })
      .from(applications)
      .where(
        and(
          eq(applications.userId, userId),
          eq(applications.role, 'SELLER')
        )
      )
      .orderBy(desc(applications.submittedAt))
      .limit(1),
  ]);

  const sellerApp = sellerAppRows[0] || null;
  const hasSellerProfile = Boolean(
    userRecord?.sellerOnboarded ||
    userRecord?.sellerPaid ||
    sellerProfile ||
    sellerApp
  );

  if (!hasSellerProfile) {
    return {
      hasSellerProfile: false,
      sellerProfileId: null,
      sellerApproved: false,
      sellerStatus: null,
    };
  }

  const adminStatusRaw = sellerProfile?.categoryDetails?.adminStatus;
  const appStatusRaw = sellerApp?.overallStatus
    ? String(sellerApp.overallStatus).toUpperCase()
    : null;

  let sellerStatus = 'Pending Review';
  if (adminStatusRaw) {
    sellerStatus = adminStatusRaw;
  } else if (appStatusRaw === 'APPROVED') {
    sellerStatus = 'Approved';
  } else if (appStatusRaw === 'DETAILS_REQUIRED') {
    sellerStatus = 'Details Required';
  } else if (appStatusRaw === 'REJECTED') {
    sellerStatus = 'Rejected';
  } else if (appStatusRaw === 'SUSPENDED') {
    sellerStatus = 'Suspended';
  } else if (appStatusRaw === 'PENDING_REVIEW') {
    sellerStatus = 'Pending Review';
  } else if (appStatusRaw === 'PAYMENT_PENDING') {
    sellerStatus = 'PAYMENT_PENDING';
  }

  return {
    hasSellerProfile: true,
    sellerProfileId: sellerProfile?.id || null,
    sellerApproved: sellerStatus === 'Approved',
    sellerStatus,
  };
};

/**
 * Resolve authoritative buyer onboarding & Admin approval status for a userId.
 * Returns { hasBuyerProfile, buyerApproved, buyerStatus }.
 * A buyer is approved ONLY if Admin set status to Approved / APPROVED.
 */
export const getBuyerApprovalState = async (userId, userRecord = null) => {
  const [buyerProfile, buyerAppRows] = await Promise.all([
    findBuyerByUserId(userId),
    db
      .select({
        id: applications.id,
        overallStatus: applications.overallStatus,
      })
      .from(applications)
      .where(
        and(
          eq(applications.userId, userId),
          eq(applications.role, 'BUYER')
        )
      )
      .orderBy(desc(applications.submittedAt))
      .limit(1),
  ]);

  const buyerApp = buyerAppRows[0] || null;
  const hasBuyerProfile = Boolean(
    userRecord?.buyerOnboarded ||
    userRecord?.buyerPaid ||
    buyerProfile ||
    buyerApp
  );

  if (!hasBuyerProfile) {
    return {
      hasBuyerProfile: false,
      buyerProfileId: null,
      buyerApproved: false,
      buyerStatus: null,
      buyerType: null,
      buyerCategoryId: null,
      resolvedCategoryMapping: null,
    };
  }

  const adminStatusRaw = buyerProfile?.categoryDetails?.adminStatus;
  const appStatusRaw = buyerApp?.overallStatus
    ? String(buyerApp.overallStatus).toUpperCase()
    : null;

  let buyerStatus = 'Pending Review';
  if (adminStatusRaw) {
    buyerStatus = adminStatusRaw;
  } else if (appStatusRaw === 'APPROVED') {
    buyerStatus = 'Approved';
  } else if (appStatusRaw === 'DETAILS_REQUIRED') {
    buyerStatus = 'Details Required';
  } else if (appStatusRaw === 'REJECTED') {
    buyerStatus = 'Rejected';
  } else if (appStatusRaw === 'SUSPENDED') {
    buyerStatus = 'Suspended';
  } else if (appStatusRaw === 'PENDING_REVIEW') {
    buyerStatus = 'Pending Review';
  } else if (appStatusRaw === 'PAYMENT_PENDING') {
    buyerStatus = 'PAYMENT_PENDING';
  } else if (userRecord?.buyerPaid) {
    buyerStatus = 'Approved';
  }

  return {
    hasBuyerProfile: true,
    buyerProfileId: buyerProfile?.id || null,
    buyerApproved: buyerStatus === 'Approved',
    buyerStatus,
    buyerType: buyerProfile?.buyerType || null,
    buyerCategoryId: buyerProfile?.buyerCategoryId || null,
    resolvedCategoryMapping: buyerProfile?.categoryDetails?.resolvedCategoryMapping || null,
  };
};

