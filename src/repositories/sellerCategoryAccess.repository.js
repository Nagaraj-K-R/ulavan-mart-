import crypto from 'node:crypto';
import { eq, and, gt, or, isNull, desc } from 'drizzle-orm';
import { db } from '../config/db.js';
import { sellerCategoryAccess, productCategories, membershipPlans } from '../models/schema.js';

/**
 * Fetch all active, unexpired categories unlocked for a seller
 * Joined with product_categories so frontend gets category id, code, name, and formSchema
 */
export const findActiveBySellerId = async (sellerId) => {
  const now = new Date();
  return await db
    .select({
      accessId: sellerCategoryAccess.id,
      categoryId: sellerCategoryAccess.categoryId,
      paymentId: sellerCategoryAccess.paymentId,
      status: sellerCategoryAccess.status,
      unlockedAt: sellerCategoryAccess.unlockedAt,
      expiresAt: sellerCategoryAccess.expiresAt,
      code: productCategories.code,
      name: productCategories.name,
      subcategories: productCategories.subcategories,
      formSchema: productCategories.formSchema,
    })
    .from(sellerCategoryAccess)
    .innerJoin(productCategories, eq(sellerCategoryAccess.categoryId, productCategories.id))
    .where(
      and(
        eq(sellerCategoryAccess.sellerId, sellerId),
        eq(sellerCategoryAccess.status, 'ACTIVE'),
        eq(productCategories.isActive, true),
        or(isNull(sellerCategoryAccess.expiresAt), gt(sellerCategoryAccess.expiresAt, now))
      )
    );
};

/**
 * Fetch all category subscriptions (active + expired) with expiry metadata for Subscription & Billing UI
 */
export const findAllWithExpiryBySellerId = async (sellerId) => {
  const nowMs = Date.now();
  const rows = await db
    .select({
      accessId: sellerCategoryAccess.id,
      categoryId: sellerCategoryAccess.categoryId,
      paymentId: sellerCategoryAccess.paymentId,
      status: sellerCategoryAccess.status,
      unlockedAt: sellerCategoryAccess.unlockedAt,
      expiresAt: sellerCategoryAccess.expiresAt,
      code: productCategories.code,
      name: productCategories.name,
      planId: productCategories.planId,
      planName: membershipPlans.name,
      priceInPaise: membershipPlans.priceInPaise,
      durationDays: membershipPlans.durationDays,
    })
    .from(sellerCategoryAccess)
    .innerJoin(productCategories, eq(sellerCategoryAccess.categoryId, productCategories.id))
    .leftJoin(membershipPlans, eq(productCategories.planId, membershipPlans.id))
    .where(eq(sellerCategoryAccess.sellerId, sellerId))
    .orderBy(desc(sellerCategoryAccess.unlockedAt));

  return rows.map((row) => {
    const expMs = row.expiresAt ? new Date(row.expiresAt).getTime() : null;
    const isExpired = expMs !== null ? expMs <= nowMs : false;
    const daysRemaining =
      expMs !== null ? Math.max(0, Math.ceil((expMs - nowMs) / (1000 * 60 * 60 * 24))) : 365;
    return {
      ...row,
      isExpired,
      daysRemaining,
      effectiveStatus: row.status !== 'ACTIVE' ? row.status : isExpired ? 'EXPIRED' : 'ACTIVE',
      priceRupees: row.priceInPaise ? Math.round(Number(row.priceInPaise) / 100) : 365,
    };
  });
};

/**
 * Check if a specific category is currently unlocked for a seller
 */
export const hasCategoryAccess = async (sellerId, categoryId) => {
  const unlocked = await findActiveBySellerId(sellerId);
  return unlocked.some(
    (row) => row.categoryId === categoryId || row.code === categoryId || row.name === categoryId
  );
};

/**
 * Grant (or renew) access to one or more categories after Razorpay payment verification
 */
export const grantCategoryAccess = async ({ sellerId, categoryIds = [], paymentId = null, durationDays = 365 }) => {
  if (!sellerId || !Array.isArray(categoryIds) || categoryIds.length === 0) {
    return [];
  }

  const expiresAt = durationDays
    ? new Date(Date.now() + Number(durationDays) * 24 * 60 * 60 * 1000)
    : null;

  const results = [];
  for (const categoryId of categoryIds) {
    const id = `sca_${crypto.randomUUID().slice(0, 12)}`;
    const [row] = await db
      .insert(sellerCategoryAccess)
      .values({
        id,
        sellerId,
        categoryId,
        paymentId,
        status: 'ACTIVE',
        unlockedAt: new Date(),
        expiresAt,
      })
      .onConflictDoUpdate({
        target: [sellerCategoryAccess.sellerId, sellerCategoryAccess.categoryId],
        set: {
          paymentId,
          status: 'ACTIVE',
          unlockedAt: new Date(),
          expiresAt,
          updatedAt: new Date(),
        },
      })
      .returning();

    results.push(row);
  }

  return results;
};