import crypto from 'node:crypto';
import { eq, and, desc, inArray } from 'drizzle-orm';
import { db, queryClient } from '../config/db.js';
import {
  buildQuantityDetailsPayload,
  extractCategoryLimitValue,
  normalizeUnitKey,
} from '../utils/quantityLimits.js';
import {
  users,
  buyerProfiles,
  buyerSellerAccess,
  buyerSavedProducts,
  payments,
  membershipPlans,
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
export const hasBuyerUnlockedSeller = async (buyerId, sellerId) => {
  if (!buyerId || !sellerId) return false;
  const rows = await db
    .select({ id: buyerSellerAccess.id })
    .from(buyerSellerAccess)
    .where(
      and(
        eq(buyerSellerAccess.buyerId, buyerId),
        eq(buyerSellerAccess.sellerId, sellerId)
      )
    )
    .limit(1);
  return Boolean(rows && rows.length > 0);
};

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
  const validAccessedRows = accessedRows.filter((r) => r.sellerId && String(r.sellerId) !== String(buyerId));
  const currentCycleRows = planStartedAt
    ? validAccessedRows.filter((r) => r.createdAt && new Date(r.createdAt).getTime() >= planStartedAt.getTime())
    : validAccessedRows;

  // Authoritative reconciliation: sum dynamic sellerSlots for every CONFIRMED BUYER_TOPUP_10 payment in current cycle
  const [planRows, topupPayments] = await Promise.all([
    db
      .select({ id: membershipPlans.id, sellerSlots: membershipPlans.sellerSlots })
      .from(membershipPlans)
      .where(inArray(membershipPlans.id, ['BUYER_ANNUAL', 'BUYER_TOPUP_10']))
      .catch(() => []),
    db
      .select({
        id: payments.id,
        metadata: payments.metadata,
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
      ),
  ]);

  const annualPlan = planRows.find((r) => String(r.id || '').toUpperCase() === 'BUYER_ANNUAL');
  const topupPlan = planRows.find((r) => String(r.id || '').toUpperCase() === 'BUYER_TOPUP_10');
  const baseAnnualSlots = Math.max(1, Number(annualPlan?.sellerSlots) || 10);
  const currentTopupSlots = Math.max(1, Number(topupPlan?.sellerSlots) || 10);

  const cycleTopups = planStartedAt
    ? topupPayments.filter((p) => {
      const dt = p.paidAt || p.createdAt;
      return dt && new Date(dt).getTime() >= planStartedAt.getTime();
    })
    : topupPayments;

  const slotTopupAudit = Array.isArray(profile?.categoryDetails?.slotTopups)
    ? profile.categoryDetails.slotTopups
    : [];
  const auditByPaymentId = new Map();
  for (const entry of slotTopupAudit) {
    if (entry?.paymentId && Number(entry?.addedSlots) >= 1) {
      auditByPaymentId.set(String(entry.paymentId), Math.round(Number(entry.addedSlots)));
    }
  }

  let totalAddedTopupSlots = 0;
  for (const p of cycleTopups) {
    const metaSlots = Number(p?.metadata?.addedSlots);
    const auditSlots = auditByPaymentId.get(String(p.id));
    if (Number.isFinite(metaSlots) && metaSlots >= 1) {
      totalAddedTopupSlots += Math.round(metaSlots);
    } else if (Number.isFinite(auditSlots) && auditSlots >= 1) {
      totalAddedTopupSlots += Math.round(auditSlots);
    } else {
      totalAddedTopupSlots += currentTopupSlots;
    }
  }

  const expectedMinimumLimit = baseAnnualSlots + totalAddedTopupSlots;
  const currentLimit = Number(profile?.sellerSlotsLimit || baseAnnualSlots);
  const sellerSlotsLimit = Math.max(currentLimit, expectedMinimumLimit);

  if (currentLimit !== sellerSlotsLimit) {
    if (profile) {
      await db
        .update(buyerProfiles)
        .set({ sellerSlotsLimit, updatedAt: new Date() })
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
 * Resolve the buyer's latest confirmed BUYER payment ID for audit linking.
 * @param {string} buyerId
 * @returns {Promise<string|null>}
 */
export const findLatestConfirmedBuyerPaymentId = async (buyerId) => {
  if (!buyerId) return null;
  const rows = await db
    .select({ id: payments.id })
    .from(payments)
    .where(
      and(
        eq(payments.userId, buyerId),
        eq(payments.role, 'BUYER'),
        inArray(payments.status, ['CONFIRMED', 'PAID', 'CAPTURED', 'SUCCESS'])
      )
    )
    .orderBy(desc(payments.paidAt), desc(payments.createdAt))
    .limit(1);
  return rows[0]?.id || null;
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

  // Dual-role protection: never unlock or consume a buyer slot on the user's own seller listing
  if (String(buyerId) === String(sellerId)) {
    const error = new Error('You cannot unlock or contact your own seller listing.');
    error.statusCode = 400;
    error.code = 'SELF_ACCESS_NOT_ALLOWED';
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
    // Backfill audit payment link lazily if an older row had NULL payment_id
    if (!existing.paymentId) {
      const resolvedPaymentId = paymentId || (await findLatestConfirmedBuyerPaymentId(buyerId));
      if (resolvedPaymentId) {
        await db
          .update(buyerSellerAccess)
          .set({ paymentId: resolvedPaymentId })
          .where(eq(buyerSellerAccess.id, existing.id));
      }
    }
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
      `You have used all ${accessState.sellerSlotsLimit} Seller access slots in your plan. Unlock +2 additional Sellers for ₹2.`
    );
    error.statusCode = 403;
    error.code = 'SELLER_SLOTS_EXHAUSTED';
    throw error;
  }

  const resolvedPaymentId = paymentId || (await findLatestConfirmedBuyerPaymentId(buyerId));

  await db
    .insert(buyerSellerAccess)
    .values({
      id: `bsa_${crypto.randomUUID().slice(0, 12)}`,
      buyerId,
      sellerId,
      paymentId: resolvedPaymentId,
      createdAt: new Date(),
    })
    .onConflictDoNothing();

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

    // Idempotency guard: never credit the same paymentId twice
    if (
      paymentId &&
      prevTopups.some((t) => t?.paymentId && String(t.paymentId) === String(paymentId))
    ) {
      return existing;
    }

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

    if (paymentId) {
      const [payRow] = await db
        .select({ metadata: payments.metadata })
        .from(payments)
        .where(eq(payments.id, paymentId))
        .limit(1);
      const prevMeta = payRow?.metadata && typeof payRow.metadata === 'object' ? payRow.metadata : {};
      await db
        .update(payments)
        .set({
          metadata: { ...prevMeta, addedSlots: incrementBy },
          updatedAt: now,
        })
        .where(eq(payments.id, paymentId))
        .catch(() => {});
    }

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

const resolveBuyerCategoryRowForProfile = async (profile) => {
  if (!profile) return null;
  if (profile.buyerCategoryId) {
    const byId = await queryClient`
      SELECT id, name, max_kg, quantity_limits
      FROM public.buyer_categories
      WHERE id = ${profile.buyerCategoryId}
      LIMIT 1
    `;
    if (byId[0]) return byId[0];
  }
  if (profile.buyerType) {
    const byName = await queryClient`
      SELECT id, name, max_kg, quantity_limits
      FROM public.buyer_categories
      WHERE LOWER(TRIM(name)) = LOWER(TRIM(${profile.buyerType}))
      LIMIT 1
    `;
    if (byName[0]) return byName[0];
  }
  return null;
};

export const recordPendingMoqUpgradeIfNeeded = async ({
  buyerId,
  requestedQty,
  unit = 'kg',
  productTitle = 'Product',
  productId = null,
}) => {
  let resolvedUnit = normalizeUnitKey(unit || 'kg', 'kg');
  let productMoq = null;
  if (productId) {
    const pRows = await queryClient`
      SELECT moq FROM public.products WHERE id = ${String(productId).slice(0, 120)} LIMIT 1
    `;
    productMoq = pRows[0]?.moq || null;
    if (!unit && productMoq?.unit) {
      resolvedUnit = normalizeUnitKey(productMoq.unit, 'kg');
    }
  }
  const rawNum =
    parseFloat(String(requestedQty || '').replace(/[^0-9.]/g, '')) ||
    Number(productMoq?.quantity || 0) ||
    0;
  if (rawNum <= 0) return null;

  const [profile] = await db
    .select()
    .from(buyerProfiles)
    .where(eq(buyerProfiles.userId, buyerId))
    .limit(1);

  if (!profile) return null;
  const matchedCategory = await resolveBuyerCategoryRowForProfile(profile);
  const categoryLimit = matchedCategory
    ? extractCategoryLimitValue(matchedCategory, resolvedUnit)
    : getBaseMaxKgForBuyerType(profile?.buyerType || 'Individual');

  if (!categoryLimit || rawNum <= categoryLimit) return null;

  const details =
    profile.categoryDetails && typeof profile.categoryDetails === 'object'
      ? profile.categoryDetails
      : {};
  const unlockedMax = Number(details.moqUnlockedMaxKg || 0);
  if (unlockedMax >= rawNum) return null;

  const effectiveLimit = Math.max(categoryLimit, unlockedMax);
  if (rawNum <= effectiveLimit) return null;

  let suggestedTier = 'Industrial Manufacturer';
  let targetMaxKg = 999999;
  const higherCats = await queryClient`
    SELECT id, name, max_kg, quantity_limits
    FROM public.buyer_categories
    WHERE is_active = TRUE
  `;
  const matchingHigher = higherCats
    .map((c) => ({ cat: c, lim: extractCategoryLimitValue(c, resolvedUnit) }))
    .filter((x) => x.lim === null || x.lim >= rawNum)
    .sort((a, b) => {
      if (a.lim === null && b.lim === null) return 0;
      if (a.lim === null) return 1;
      if (b.lim === null) return -1;
      return a.lim - b.lim;
    })[0];
  if (matchingHigher?.cat) {
    suggestedTier = matchingHigher.cat.name;
    targetMaxKg = matchingHigher.lim || 999999;
  }

  const existingDetails = details;
  const existingPending = existingDetails.pendingMoqUpgrade;
  if (
    existingPending &&
    Number(existingPending.targetMaxKg || 0) >= targetMaxKg &&
    Number(existingPending.requestedQty || 0) >= rawNum
  ) {
    return existingPending;
  }

  const pendingMoqUpgrade = {
    id: `moq_${Date.now()}`,
    currentRole: matchedCategory?.name || profile.buyerType || 'Buyer',
    currentMaxKg: effectiveLimit,
    unit: resolvedUnit,
    requestedQty: Math.round(rawNum * 100) / 100,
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

export const recordBuyerQuantityAccessIfExceeded = async ({
  buyerId,
  productId = null,
  productTitle = null,
  requestedQty = null,
  unit = null,
  source = 'CONNECT_CHAT_MODAL',
}) => {
  await ensureBuyerQuantityAccessTable();
  if (!buyerId) return null;

  let productMoq = null;
  let resolvedTitle = productTitle;
  if (productId) {
    const pRows = await queryClient`
      SELECT name, moq FROM public.products WHERE id = ${String(productId).slice(0, 120)} LIMIT 1
    `;
    if (pRows[0]) {
      productMoq = pRows[0].moq || null;
      resolvedTitle = resolvedTitle || pRows[0].name;
    }
  }

  const resolvedUnit = normalizeUnitKey(unit || productMoq?.unit || 'kg', 'kg');
  const rawNum =
    parseFloat(String(requestedQty || '').replace(/[^0-9.]/g, '')) ||
    Number(productMoq?.quantity || 0) ||
    0;
  if (rawNum <= 0) return null;

  const [profile] = await db
    .select()
    .from(buyerProfiles)
    .where(eq(buyerProfiles.userId, buyerId))
    .limit(1);
  if (!profile) return null;

  const matchedCategory = await resolveBuyerCategoryRowForProfile(profile);
  const categoryLimit = matchedCategory
    ? extractCategoryLimitValue(matchedCategory, resolvedUnit)
    : getBaseMaxKgForBuyerType(profile?.buyerType || 'Individual');
  if (!categoryLimit || categoryLimit <= 0 || rawNum <= categoryLimit) return null;

  // Dedupe rapid duplicate writes when both frontend & backend fire on the same click
  if (productId) {
    const recent = await queryClient`
      SELECT id FROM public.buyer_quantity_access
      WHERE user_id = ${buyerId}
        AND product_id = ${String(productId).slice(0, 120)}
        AND created_at > NOW() - INTERVAL '15 seconds'
      LIMIT 1
    `;
    if (recent[0]) return recent[0];
  }

  const higherCats = await queryClient`
    SELECT id, name, max_kg, quantity_limits
    FROM public.buyer_categories
    WHERE is_active = TRUE
  `;
  const matchingHigher = higherCats
    .map((c) => ({ cat: c, lim: extractCategoryLimitValue(c, resolvedUnit) }))
    .filter((x) => x.lim === null || x.lim >= rawNum)
    .sort((a, b) => {
      if (a.lim === null && b.lim === null) return 0;
      if (a.lim === null) return 1;
      if (b.lim === null) return -1;
      return a.lim - b.lim;
    })[0];

  return await recordBuyerQuantityAccessLog(
    { id: buyerId },
    {
      fromCategory: matchedCategory?.name || profile.buyerType || 'Individual',
      fromMaxKg: categoryLimit,
      fromMaxValue: categoryLimit,
      fromMaxUnit: resolvedUnit,
      toCategory: matchingHigher?.cat?.name || 'Industrial Manufacturer',
      requestedKg: rawNum,
      requestedValue: rawNum,
      requestedUnit: resolvedUnit,
      unit: resolvedUnit,
      productId,
      productTitle: resolvedTitle,
      source,
    }
  );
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

let quantityAccessTableEnsured = false;
export const ensureBuyerQuantityAccessTable = async () => {
  if (quantityAccessTableEnsured) return;
  await queryClient.unsafe(`
    CREATE TABLE IF NOT EXISTS public.buyer_quantity_access (
      id VARCHAR(64) PRIMARY KEY,
      user_id VARCHAR(64) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
      buyer_name VARCHAR(200),
      buyer_email VARCHAR(200),
      from_category VARCHAR(120),
      from_max_kg INTEGER,
      to_category VARCHAR(120),
      requested_kg NUMERIC,
      product_id VARCHAR(120),
      product_title VARCHAR(255),
      source VARCHAR(64),
      quantity_details JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
    );
    ALTER TABLE public.buyer_quantity_access
      ADD COLUMN IF NOT EXISTS quantity_details JSONB NOT NULL DEFAULT '{}'::jsonb;
    UPDATE public.buyer_quantity_access b
    SET quantity_details = jsonb_strip_nulls(jsonb_build_object(
      'unit', COALESCE(NULLIF(LOWER(TRIM(p.moq->>'unit')), ''), 'kg'),
      'productUnit', NULLIF(LOWER(TRIM(p.moq->>'unit')), ''),
      'fromMax', CASE WHEN b.from_max_kg IS NOT NULL THEN jsonb_build_object('value', b.from_max_kg, 'unit', COALESCE(NULLIF(LOWER(TRIM(p.moq->>'unit')), ''), 'kg')) ELSE NULL END,
      'requested', CASE WHEN b.requested_kg IS NOT NULL THEN jsonb_build_object('value', b.requested_kg, 'unit', COALESCE(NULLIF(LOWER(TRIM(p.moq->>'unit')), ''), 'kg')) ELSE NULL END
    ))
    FROM public.products p
    WHERE b.product_id = p.id
      AND (b.quantity_details IS NULL OR b.quantity_details = '{}'::jsonb);
  `);
  quantityAccessTableEnsured = true;
};

export const recordBuyerQuantityAccessLog = async (user, payload = {}) => {
  await ensureBuyerQuantityAccessTable();
  const [userRow] = await db
    .select({ name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);
  const buyerName = userRow?.name || user.name || null;
  const buyerEmail = userRow?.email || user.email || null;
  let productMoq = null;
  if (payload.productId) {
    const prodRows = await queryClient`
      SELECT moq FROM public.products WHERE id = ${String(payload.productId).slice(0, 120)} LIMIT 1
    `;
    productMoq = prodRows[0]?.moq || null;
  }
  const quantityDetails = buildQuantityDetailsPayload(payload, productMoq);
  const numericFromMax =
    payload.fromMaxKg != null && Number(payload.fromMaxKg) > 0
      ? Math.round(Number(payload.fromMaxKg))
      : quantityDetails?.fromMax?.value && Number(quantityDetails.fromMax.value) > 0
        ? Math.round(Number(quantityDetails.fromMax.value))
        : null;
  const numericRequested =
    payload.requestedKg != null && !Number.isNaN(Number(payload.requestedKg))
      ? Number(payload.requestedKg)
      : quantityDetails?.requested?.value != null && !Number.isNaN(Number(quantityDetails.requested.value))
        ? Number(quantityDetails.requested.value)
        : null;
  const id = `BQA_${Date.now()}_${crypto.randomInt(1000, 9999)}`;
  const rows = await queryClient`
    INSERT INTO public.buyer_quantity_access (
      id, user_id, buyer_name, buyer_email, from_category, from_max_kg,
      to_category, requested_kg, product_id, product_title, source, quantity_details
    ) VALUES (
      ${id},
      ${user.id},
      ${buyerName},
      ${buyerEmail},
      ${payload.fromCategory ? String(payload.fromCategory).slice(0, 120) : null},
      ${numericFromMax},
      ${payload.toCategory ? String(payload.toCategory).slice(0, 120) : null},
      ${numericRequested},
      ${payload.productId ? String(payload.productId).slice(0, 120) : null},
      ${payload.productTitle ? String(payload.productTitle).slice(0, 255) : null},
      ${payload.source ? String(payload.source).slice(0, 64) : 'CONNECT_CHAT'},
      ${JSON.stringify(quantityDetails)}::jsonb
    )
    RETURNING *;
  `;
  return rows[0] || { id };
};
