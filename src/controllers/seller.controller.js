import { eq, desc } from 'drizzle-orm';
import { db } from '../config/db.js';
import { enquiries, products, payments } from '../models/schema.js';
import * as onboardingService from '../services/onboarding.service.js';
import * as profileRepository from '../repositories/profile.repository.js';
import { assertAuthorized } from '../utils/authGuard.js';
import * as sellerCategoryAccessRepo from '../repositories/sellerCategoryAccess.repository.js';
/**
 * Controller: Get Seller Dashboard (Gate 2 Guarded)
 * @route GET /api/v1/seller/dashboard
 */
export const getDashboard = async (req, res) => {
  try {
    // Gate 2 Assertion: Re-verify JWT and assert Seller onboarding authorization
    const authUser = await assertAuthorized(req, {
      requireSellerOnboarded: true,
    });

    const result = await onboardingService.getSellerDashboardService(authUser.id);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to load seller dashboard.',
    });
  }
};

/**
 * Controller: Get Seller Profile (Gate 2 Guarded)
 * @route GET /api/v1/seller/profile
 */
export const getSellerProfile = async (req, res) => {
  try {
    const authUser = await assertAuthorized(req, {
      requireSellerOnboarded: true,
    });

    const result = await onboardingService.getSellerProfileService(authUser.id);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch seller profile.',
    });
  }
};

/**
 * Controller: Update Seller Profile (Gate 2 Guarded)
 * @route PUT /api/v1/seller/profile
 */
export const updateSellerProfile = async (req, res) => {
  try {
    const authUser = await assertAuthorized(req, {
      requireSellerOnboarded: true,
    });

    const result = await onboardingService.updateSellerProfileService(authUser.id, req.body);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to update seller profile.',
    });
  }
};

/**
 * Controller: Get Seller's Unlocked Categories (Gate 2 Guarded)
 * @route GET /api/v1/seller/unlocked-categories
 */
export const getUnlockedCategories = async (req, res) => {
  try {
    const authUser = await assertAuthorized(req, {
      requireSellerOnboarded: true,
    });

    let [unlocked, subscriptions] = await Promise.all([
      sellerCategoryAccessRepo.findActiveBySellerId(authUser.id),
      sellerCategoryAccessRepo.findAllWithExpiryBySellerId(authUser.id),
    ]);

    // Auto-heal: if seller already paid / is active but seller_category_access is empty (e.g. "Other" mapped category),
    // backfill from seller_profiles.sellerType and resolvedCategoryMapping.
    if (unlocked.length === 0 && authUser.sellerPaid) {
      const sellerProfile = await profileRepository.findSellerByUserId(authUser.id).catch(() => null);
      const catDetails =
        sellerProfile?.categoryDetails && typeof sellerProfile.categoryDetails === 'object'
          ? sellerProfile.categoryDetails
          : {};
      const resolvedId = catDetails?.resolvedCategoryMapping?.resolvedCategoryId;
      const profileTypes = Array.isArray(sellerProfile?.sellerType) ? sellerProfile.sellerType : [];
      const candidateIds = Array.from(
        new Set(
          [resolvedId, ...profileTypes].filter(
            (v) => typeof v === 'string' && v.trim() && v.trim().toUpperCase() !== 'OTHER'
          )
        )
      ).filter((v) => v.startsWith('cat_'));
      if (candidateIds.length > 0) {
        await sellerCategoryAccessRepo.grantCategoryAccess({
          sellerId: authUser.id,
          categoryIds: candidateIds,
          durationDays: 365,
        }).catch(() => {});
        [unlocked, subscriptions] = await Promise.all([
          sellerCategoryAccessRepo.findActiveBySellerId(authUser.id),
          sellerCategoryAccessRepo.findAllWithExpiryBySellerId(authUser.id),
        ]);
      }
    }

    return res.status(200).json({
      success: true,
      data: unlocked,
      categoryIds: unlocked.map((c) => c.categoryId),
      subscriptions,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch unlocked categories.',
    });
  }
};

const fmtNotifTime = (d) => {
  if (!d) return 'Recent';
  try {
    return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return 'Recent';
  }
};

export const getSellerNotifications = async (req, res) => {
  try {
    const authUser = await assertAuthorized(req, { requireSellerOnboarded: true });
    const [sellerProfile, enqRows, prodRows, payRows] = await Promise.all([
      profileRepository.findSellerByUserId(authUser.id),
      db.select().from(enquiries).where(eq(enquiries.sellerId, authUser.id)).orderBy(desc(enquiries.updatedAt)).limit(20),
      db.select().from(products).where(eq(products.sellerId, authUser.id)).orderBy(desc(products.updatedAt)).limit(20),
      db.select().from(payments).where(eq(payments.userId, authUser.id)).orderBy(desc(payments.createdAt)).limit(15),
    ]);

    const readIds = Array.isArray(sellerProfile?.categoryDetails?.readNotificationIds)
      ? sellerProfile.categoryDetails.readNotificationIds
      : [];
    const readSet = new Set(readIds);
    const items = [];

    for (const e of enqRows) {
      const id = `enq_${e.id}`;
      items.push({
        id,
        title: `Buyer enquiry on ${e.productTitle || 'your product'}`,
        message: e.message || 'New buyer enquiry received.',
        category: 'Enquiries',
        time: fmtNotifTime(e.updatedAt || e.createdAt),
        sortTs: new Date(e.updatedAt || e.createdAt || 0).getTime(),
        unread: !readSet.has(id),
      });
    }

    for (const p of prodRows) {
      const st = String(p.status || '').toUpperCase();
      if (!['APPROVED', 'PUBLISHED', 'REJECTED', 'SUBMITTED'].includes(st)) continue;
      const id = `prod_${p.id}_${st}`;
      items.push({
        id,
        title:
          st === 'APPROVED' || st === 'PUBLISHED'
            ? `Listing approved: ${p.name}`
            : st === 'REJECTED'
              ? `Listing needs update: ${p.name}`
              : `Listing submitted: ${p.name}`,
        message: p.adminComments || `Your product "${p.name}" is currently ${st.toLowerCase()}.`,
        category: 'Listings',
        time: fmtNotifTime(p.reviewedAt || p.updatedAt || p.createdAt),
        sortTs: new Date(p.reviewedAt || p.updatedAt || p.createdAt || 0).getTime(),
        unread: !readSet.has(id),
      });
    }

    for (const pay of payRows) {
      if (String(pay.status || '').toUpperCase() !== 'SUCCESS') continue;
      const id = `pay_${pay.id}`;
      items.push({
        id,
        title: `Payment confirmed · ₹${Math.round(Number(pay.amount || 0) / 100)}`,
        message: `Plan ${pay.planId || 'SELLER_ANNUAL'} activated.`,
        category: 'Payments',
        time: fmtNotifTime(pay.paidAt || pay.createdAt),
        sortTs: new Date(pay.paidAt || pay.createdAt || 0).getTime(),
        unread: !readSet.has(id),
      });
    }

    const adminStatus = sellerProfile?.categoryDetails?.adminStatus;
    if (adminStatus) {
      const id = `acc_${adminStatus}`;
      items.push({
        id,
        title: `Seller account status: ${adminStatus}`,
        message: sellerProfile?.categoryDetails?.adminComments || `Your seller verification status is ${adminStatus}.`,
        category: 'Account',
        time: fmtNotifTime(sellerProfile.updatedAt),
        sortTs: new Date(sellerProfile.updatedAt || 0).getTime(),
        unread: !readSet.has(id),
      });
    }

    items.sort((a, b) => b.sortTs - a.sortTs);
    return res.status(200).json({ success: true, data: items });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch seller notifications.',
    });
  }
};

export const markSellerNotificationsRead = async (req, res) => {
  try {
    const authUser = await assertAuthorized(req, { requireSellerOnboarded: true });
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : [];
    const unreadIds = Array.isArray(req.body?.unreadIds) ? req.body.unreadIds.map(String) : [];
    const sellerProfile = await profileRepository.findSellerByUserId(authUser.id);
    const prevDetails =
      sellerProfile?.categoryDetails && typeof sellerProfile.categoryDetails === 'object'
        ? sellerProfile.categoryDetails
        : {};
    const prevRead = new Set(Array.isArray(prevDetails.readNotificationIds) ? prevDetails.readNotificationIds : []);
    ids.forEach((id) => prevRead.add(id));
    unreadIds.forEach((id) => prevRead.delete(id));

    await profileRepository.upsertSeller(authUser.id, {
      categoryDetails: {
        ...prevDetails,
        readNotificationIds: Array.from(prevRead).slice(-200),
      },
    });
    return res.status(200).json({ success: true });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to update notification read state.',
    });
  }
};