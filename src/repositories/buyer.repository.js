import crypto from 'node:crypto';
import { eq, and, desc, inArray } from 'drizzle-orm';
import { db, queryClient } from '../config/db.js';
import {
  users,
  buyerProfiles,
  buyerSellerAccess,
  buyerSavedProducts,
  payments,
} from '../models/schema.js';

let slotsSchemaEnsured = false;
export const ensureBuyerSlotsColumns = async () => {
  if (slotsSchemaEnsured) return;
  await queryClient.unsafe(`
    ALTER TABLE public.buyer_profiles
      ADD COLUMN IF NOT EXISTS seller_slots_limit INTEGER NOT NULL DEFAULT 10,
      ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMP WITH TIME ZONE;
  `);
  slotsSchemaEnsured = true;
};

/**
 * Fetch complete Buyer access & seller-slot entitlement state from PostgreSQL.
 * @param {string} buyerId
 * @returns {Promise<object>}
 */
export const getBuyerAccessState = async (buyerId) => {
  await ensureBuyerSlotsColumns();
  const [userRow] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      mobile: users.mobile,
      buyerOnboarded: users.buyerOnboarded,
      buyerPaid: users.buyerPaid,
    })
    .from(users)
    .where(eq(users.id, buyerId))
    .limit(1);

  const [profile] = await db
    .select()
    .from(buyerProfiles)
    .where(eq(buyerProfiles.userId, buyerId))
    .limit(1);

  const accessedRows = await db
    .select({
      sellerId: buyerSellerAccess.sellerId,
      createdAt: buyerSellerAccess.createdAt,
    })
    .from(buyerSellerAccess)
    .where(eq(buyerSellerAccess.buyerId, buyerId))
    .orderBy(desc(buyerSellerAccess.createdAt));

  const planStartedAt = profile?.categoryDetails?.planStartedAt
    ? new Date(profile.categoryDetails.planStartedAt)
    : null;
  const currentCycleRows = planStartedAt
    ? accessedRows.filter((r) => r.createdAt && new Date(r.createdAt).getTime() >= planStartedAt.getTime())
    : accessedRows;

  // Authoritative reconciliation: count every CONFIRMED ₹10 BUYER_TOPUP_10 payment in current cycle
  const topupPayments = await db
    .select({
      id: payments.id,
      paidAt: payments.paidAt,
      createdAt: payments.createdAt,
    })
    .from(payments)
    .where(
      and(
        eq(payments.userId, buyerId),
        eq(payments.planId, 'BUYER_TOPUP_10'),
        inArray(payments.status, ['CONFIRMED', 'SUCCESS'])
      )
    );

  const cycleTopups = planStartedAt
    ? topupPayments.filter((p) => {
        const dt = p.paidAt || p.createdAt;
        return dt && new Date(dt).getTime() >= planStartedAt.getTime();
      })
    : topupPayments;

  const expectedMinimumLimit = 10 + cycleTopups.length * 10;
  let sellerSlotsLimit = Number(profile?.sellerSlotsLimit || 10);

  if (sellerSlotsLimit < expectedMinimumLimit) {
    sellerSlotsLimit = expectedMinimumLimit;
    if (profile) {
      await db
        .update(buyerProfiles)
        .set({ sellerSlotsLimit: expectedMinimumLimit, updatedAt: new Date() })
        .where(eq(buyerProfiles.userId, buyerId));
    }
  }

  const usedSlots = currentCycleRows.length;
  const remainingSlots = Math.max(0, sellerSlotsLimit - usedSlots);

  const nowMs = Date.now();
  const toUtcDayStart = (d) => {
    const dt = new Date(d);
    return Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
  };
  const todayUtc = toUtcDayStart(nowMs);
  const expDate = profile?.planExpiresAt ? new Date(profile.planExpiresAt) : null;
  const expMs = expDate ? expDate.getTime() : null;
  const daysRemaining =
    expMs !== null ? Math.max(0, Math.round((toUtcDayStart(expMs) - todayUtc) / 86400000)) : 365;
  const isExpired = expMs !== null ? (daysRemaining <= 0 || expMs <= nowMs) : false;

  const moqAccess = buildMoqAccessState(profile);

  return {
    user: userRow || null,
    profile: profile || null,
    buyerPaid: Boolean(userRow?.buyerPaid),
    buyerOnboarded: Boolean(userRow?.buyerOnboarded),
    sellerSlotsLimit,
    usedSlots,
    remainingSlots,
    unlockedSellerIds: currentCycleRows.map((r) => r.sellerId),
    planStartedAt: profile?.categoryDetails?.planStartedAt || null,
    planExpiresAt: profile?.planExpiresAt || null,
    daysRemaining,
    isExpired,
    moqAccess,
  };
};

/**
 * Ensure Buyer has access to approach a Seller; consumes 1 slot if new Seller.
 * Duplicate enquiries to the same Seller consume 0 extra slots (BRD 8.10).
 * @param {object} params
 * @returns {Promise<{ alreadyUnlocked: boolean, accessState: object }>}
 */
export const ensureBuyerCanAccessSeller = async ({ buyerId, sellerId, paymentId = null }) => {
  if (!buyerId || !sellerId) {
    const error = new Error('Buyer ID and Seller ID are required.');
    error.statusCode = 400;
    throw error;
  }

  const [existing] = await db
    .select()
    .from(buyerSellerAccess)
    .where(
      and(
        eq(buyerSellerAccess.buyerId, buyerId),
        eq(buyerSellerAccess.sellerId, sellerId)
      )
    )
    .limit(1);

  const accessState = await getBuyerAccessState(buyerId);

  // Allow continuing chats with previously unlocked/contacted sellers even after plan expiry
  if (existing) {
    return { alreadyUnlocked: true, accessState };
  }

  if (accessState.isExpired) {
    const error = new Error('Your 1-year Buyer access plan has expired. Please pay ₹365 to renew and contact new sellers.');
    error.statusCode = 403;
    error.code = 'BUYER_PLAN_EXPIRED';
    throw error;
  }

  if (accessState.remainingSlots <= 0) {
    const error = new Error(
      `You have used all ${accessState.sellerSlotsLimit} Seller access slots in your plan. Unlock +10 additional Sellers for ₹10.`
    );
    error.statusCode = 403;
    error.code = 'SELLER_SLOTS_EXHAUSTED';
    throw error;
  }

  if (existing) {
    await db
      .update(buyerSellerAccess)
      .set({ createdAt: new Date(), paymentId })
      .where(eq(buyerSellerAccess.id, existing.id));
  } else {
    await db
      .insert(buyerSellerAccess)
      .values({
        id: `bsa_${crypto.randomUUID().slice(0, 12)}`,
        buyerId,
        sellerId,
        paymentId,
        createdAt: new Date(),
      })
      .onConflictDoNothing();
  }

  const updatedState = await getBuyerAccessState(buyerId);
  return { alreadyUnlocked: false, accessState: updatedState };
};

/**
 * Fetch saved product IDs for a Buyer
 * @param {string} buyerId
 * @returns {Promise<Array<string>>}
 */
export const getSavedProductIds = async (buyerId) => {
  const rows = await db
    .select({ productId: buyerSavedProducts.productId })
    .from(buyerSavedProducts)
    .where(eq(buyerSavedProducts.buyerId, buyerId))
    .orderBy(desc(buyerSavedProducts.createdAt));
  return rows.map((r) => r.productId);
};

/**
 * Toggle a product in Buyer's saved list
 * @param {string} buyerId
 * @param {string} productId
 * @returns {Promise<{ saved: boolean, savedProductIds: Array<string> }>}
 */
export const toggleSavedProduct = async (buyerId, productId) => {
  const [existing] = await db
    .select()
    .from(buyerSavedProducts)
    .where(
      and(
        eq(buyerSavedProducts.buyerId, buyerId),
        eq(buyerSavedProducts.productId, productId)
      )
    )
    .limit(1);

  let saved;
  if (existing) {
    await db
      .delete(buyerSavedProducts)
      .where(eq(buyerSavedProducts.id, existing.id));
    saved = false;
  } else {
    await db
      .insert(buyerSavedProducts)
      .values({
        id: `bsp_${crypto.randomUUID().slice(0, 12)}`,
        buyerId,
        productId,
        createdAt: new Date(),
      })
      .onConflictDoNothing();
    saved = true;
  }

  const savedProductIds = await getSavedProductIds(buyerId);
  return { saved, savedProductIds };
};

/**
 * Add extra seller enquiry slots to a Buyer profile after ₹10 top-up payment.
 * Persists the incremented seller_slots_limit and top-up audit trail in PostgreSQL.
 * @param {object} params
 * @returns {Promise<object>}
 */
export const addExtraBuyerSellerSlots = async ({
  buyerId,
  extraSlots = 10,
  paymentId = null,
  planId = 'BUYER_TOPUP_10',
}) => {
  await ensureBuyerSlotsColumns();
  const now = new Date();
  const oneYearLater = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
  const incrementBy = Math.max(1, Number(extraSlots || 10));

  const [existing] = await db
    .select()
    .from(buyerProfiles)
    .where(eq(buyerProfiles.userId, buyerId))
    .limit(1);

  if (existing) {
    const currentLimit = Number(existing.sellerSlotsLimit || 10);
    const newLimit = currentLimit + incrementBy;
    const prevExp = existing.planExpiresAt ? new Date(existing.planExpiresAt) : null;
    const isCurrentlyExpired = prevExp ? prevExp.getTime() <= now.getTime() : false;
    const prevDetails =
      existing.categoryDetails && typeof existing.categoryDetails === 'object'
        ? existing.categoryDetails
        : {};
    const prevTopups = Array.isArray(prevDetails.slotTopups) ? prevDetails.slotTopups : [];

    const [updated] = await db
      .update(buyerProfiles)
      .set({
        sellerSlotsLimit: newLimit,
        planExpiresAt: !isCurrentlyExpired && prevExp ? prevExp : oneYearLater,
        categoryDetails: {
          ...prevDetails,
          slotTopups: [
            ...prevTopups,
            {
              planId,
              paymentId,
              addedSlots: incrementBy,
              previousLimit: currentLimit,
              newLimit,
              addedAt: now.toISOString(),
            },
          ],
        },
        updatedAt: now,
      })
      .where(eq(buyerProfiles.userId, buyerId))
      .returning();

    return updated;
  }

  const [buyerUser] = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.id, buyerId))
    .limit(1);

  const initialLimit = 10 + incrementBy;
  const [created] = await db
    .insert(buyerProfiles)
    .values({
      id: `BP_${crypto.randomInt(100000, 999999)}`,
      userId: buyerId,
      buyerType: 'Individual',
      businessName: buyerUser?.name?.trim() || null,
      district: 'Tamil Nadu',
      sellerSlotsLimit: initialLimit,
      planExpiresAt: oneYearLater,
      categoryDetails: {
        planStartedAt: now.toISOString(),
        slotTopups: [
          {
            planId,
            paymentId,
            addedSlots: incrementBy,
            previousLimit: 10,
            newLimit: initialLimit,
            addedAt: now.toISOString(),
          },
        ],
      },
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  return created;
};

// [MOQ_ROLE_TIER_FEATURE] Buyer Role -> Max MOQ (kg) & Notification Upgrade Helpers
export const getBaseMaxKgForBuyerType = (buyerType = 'Individual') => {
  const norm = String(buyerType || 'Individual').trim().toLowerCase();
  if (norm.includes('individual')) return 20;
  if (norm.includes('reseller') || norm.includes('retail')) return 100;
  if (
    norm.includes('business') ||
    norm.includes('wholesale') ||
    norm.includes('trader') ||
    norm.includes('bakery') ||
    norm.includes('hotel')
  ) {
    return 500;
  }
  if (
    norm.includes('manufacturer') ||
    norm.includes('factory') ||
    norm.includes('process') ||
    norm.includes('export') ||
    norm.includes('other')
  ) {
    return 999999;
  }
  return 20;
};

export const buildMoqAccessState = (profile) => {
  const buyerType = profile?.buyerType || 'Individual';
  const baseMaxKg = getBaseMaxKgForBuyerType(buyerType);
  const details =
    profile?.categoryDetails && typeof profile.categoryDetails === 'object'
      ? profile.categoryDetails
      : {};
  const unlockedMaxKg = Number(details.moqUnlockedMaxKg || 0);
  const effectiveMaxKg = Math.max(baseMaxKg, unlockedMaxKg);
  const pendingMoqUpgrade = details.pendingMoqUpgrade || null;
  return {
    buyerType,
    baseMaxKg,
    unlockedMaxKg,
    effectiveMaxKg,
    pendingMoqUpgrade,
  };
};

export const recordPendingMoqUpgradeIfNeeded = async ({
  buyerId,
  requestedQty,
  unit = 'kg',
  productTitle = 'Product',
}) => {
  const rawNum = parseFloat(String(requestedQty || '').replace(/[^0-9.]/g, '')) || 0;
  const u = String(unit || 'kg').trim().toLowerCase();
  const qtyInKg =
    u === 'ton' || u === 'tons' || u === 'tonne'
      ? rawNum * 1000
      : u === 'quintal'
      ? rawNum * 100
      : u === 'g' || u === 'gram' || u === 'grams'
      ? rawNum / 1000
      : rawNum;

  if (qtyInKg <= 0) return null;

  const [profile] = await db
    .select()
    .from(buyerProfiles)
    .where(eq(buyerProfiles.userId, buyerId))
    .limit(1);

  if (!profile) return null;
  const currentState = buildMoqAccessState(profile);
  if (qtyInKg <= currentState.effectiveMaxKg) return null;

  let suggestedTier = 'Business';
  let targetMaxKg = 500;
  if (qtyInKg > 500) {
    suggestedTier = 'Manufacturer / Factory (Unlimited)';
    targetMaxKg = 999999;
  } else if (currentState.effectiveMaxKg < 500) {
    suggestedTier = 'Business';
    targetMaxKg = 500;
  }

  const existingDetails =
    profile.categoryDetails && typeof profile.categoryDetails === 'object'
      ? profile.categoryDetails
      : {};

  const existingPending = existingDetails.pendingMoqUpgrade;
  if (
    existingPending &&
    Number(existingPending.targetMaxKg || 0) >= targetMaxKg
  ) {
    return existingPending;
  }

  const pendingMoqUpgrade = {
    id: `moq_${Date.now()}`,
    currentRole: currentState.buyerType,
    currentMaxKg: currentState.effectiveMaxKg,
    requestedQty: Math.round(qtyInKg * 100) / 100,
    suggestedTier,
    targetMaxKg,
    productTitle,
    createdAt: new Date().toISOString(),
  };

  await db
    .update(buyerProfiles)
    .set({
      categoryDetails: {
        ...existingDetails,
        pendingMoqUpgrade,
      },
      updatedAt: new Date(),
    })
    .where(eq(buyerProfiles.userId, buyerId));

  return pendingMoqUpgrade;
};

export const confirmPendingMoqUpgrade = async (buyerId) => {
  const [profile] = await db
    .select()
    .from(buyerProfiles)
    .where(eq(buyerProfiles.userId, buyerId))
    .limit(1);

  if (!profile) {
    return {
      buyerType: 'Individual',
      baseMaxKg: 20,
      unlockedMaxKg: 500,
      effectiveMaxKg: 500,
      pendingMoqUpgrade: null,
    };
  }

  const existingDetails =
    profile.categoryDetails && typeof profile.categoryDetails === 'object'
      ? profile.categoryDetails
      : {};
  const pending = existingDetails.pendingMoqUpgrade;
  const targetMaxKg = Number(pending?.targetMaxKg || existingDetails.moqUnlockedMaxKg || 500);
  const nextUnlocked = Math.max(Number(existingDetails.moqUnlockedMaxKg || 0), targetMaxKg);

  const nextDetails = {
    ...existingDetails,
    moqUnlockedMaxKg: nextUnlocked,
    pendingMoqUpgrade: null,
  };

  const [updated] = await db
    .update(buyerProfiles)
    .set({
      categoryDetails: nextDetails,
      updatedAt: new Date(),
    })
    .where(eq(buyerProfiles.userId, buyerId))
    .returning();

  return buildMoqAccessState(updated || { ...profile, categoryDetails: nextDetails });
};
