import crypto from 'node:crypto';
import { eq, and, desc } from 'drizzle-orm';
import { db } from '../config/db.js';
import {
  users,
  buyerProfiles,
  buyerSellerAccess,
  buyerSavedProducts,
} from '../models/schema.js';

/**
 * Fetch complete Buyer access & seller-slot entitlement state from PostgreSQL.
 * @param {string} buyerId
 * @returns {Promise<object>}
 */
export const getBuyerAccessState = async (buyerId) => {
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

  const sellerSlotsLimit = Number(profile?.sellerSlotsLimit || 10);
  const usedSlots = accessedRows.length;
  const remainingSlots = Math.max(0, sellerSlotsLimit - usedSlots);

  const nowMs = Date.now();
  const expDate = profile?.planExpiresAt ? new Date(profile.planExpiresAt) : null;
  const expMs = expDate ? expDate.getTime() : null;
  const isExpired = expMs !== null ? expMs <= nowMs : false;
  const daysRemaining =
    expMs !== null ? Math.max(0, Math.ceil((expMs - nowMs) / (1000 * 60 * 60 * 24))) : 365;

  return {
    user: userRow || null,
    profile: profile || null,
    buyerPaid: Boolean(userRow?.buyerPaid),
    buyerOnboarded: Boolean(userRow?.buyerOnboarded),
    sellerSlotsLimit,
    usedSlots,
    remainingSlots,
    unlockedSellerIds: accessedRows.map((r) => r.sellerId),
    planExpiresAt: profile?.planExpiresAt || null,
    daysRemaining,
    isExpired,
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

  if (existing) {
    return { alreadyUnlocked: true, accessState };
  }

  if (accessState.isExpired) {
    const error = new Error('Your Buyer access plan has expired. Please renew your plan to contact Sellers.');
    error.statusCode = 403;
    error.code = 'BUYER_PLAN_EXPIRED';
    throw error;
  }

  if (accessState.remainingSlots <= 0) {
    const error = new Error(
      `You have used all ${accessState.sellerSlotsLimit} Seller access slots. Unlock +10 additional Sellers for ₹10.`
    );
    error.statusCode = 403;
    error.code = 'SELLER_SLOTS_EXHAUSTED';
    throw error;
  }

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
