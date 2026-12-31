import crypto from 'node:crypto';
import { razorpayClient, getRazorpayKeyId } from '../config/razorpay.js';
import * as planRepository from '../repositories/plan.repository.js';
import * as paymentRepository from '../repositories/payment.repository.js';
import * as userRepository from '../repositories/user.repository.js';
import * as applicationRepository from '../repositories/application.repository.js';
import {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../utils/cryptoSecurity.js';
import * as categoryRepository from '../repositories/category.repository.js';
import * as sellerCategoryAccessRepo from '../repositories/sellerCategoryAccess.repository.js';
import * as profileRepository from '../repositories/profile.repository.js';
import * as buyerRepository from '../repositories/buyer.repository.js';
import * as categoryRequestRepository from '../repositories/categoryRequest.repository.js';

let topupPlanEnsured = false;
const ensureBuyerTopupPlanExists = async () => {
  if (topupPlanEnsured) return;
  await planRepository.ensureSellerSlotsColumn();
  const existing = await planRepository.findById('BUYER_TOPUP_10');
  if (!existing) {
    await planRepository.create({
      id: 'BUYER_TOPUP_10',
      name: 'Additional 10 Seller Access Pack',
      role: 'BUYER',
      priceInPaise: 1000,
      currency: 'INR',
      durationDays: 365,
      sellerSlots: 10,
      description: 'Unlock access to 10 additional verified Sellers on Ulavan Santhai.',
      features: ['+10 unique Seller enquiry slots', 'No extra expiry penalty'],
      isActive: true,
    });
  }
  topupPlanEnsured = true;
};

const activateBuyerPlanAccess = async (userId, planId, paymentId = null) => {
  await userRepository.update(userId, {
    buyerOnboarded: true,
    buyerPaid: true,
  });

  await planRepository.ensureSellerSlotsColumn();
  const normalizedPlanId = String(planId || '').toUpperCase();
  const planRow = await planRepository.findById(normalizedPlanId).catch(() => null);
  const configuredSlots = Math.max(1, Number(planRow?.sellerSlots) || 10);

  const isTopup = normalizedPlanId === 'BUYER_TOPUP_10';
  if (isTopup) {
    await buyerRepository.addExtraBuyerSellerSlots({
      buyerId: userId,
      extraSlots: configuredSlots,
      paymentId,
      planId: 'BUYER_TOPUP_10',
    });
    return;
  }

  await buyerRepository.ensureBuyerSlotsColumns();
  const existingBuyerProfile = await profileRepository.findBuyerByUserId(userId);
  const now = new Date();
  const durationDays = Math.max(1, Number(planRow?.durationDays) || 365);
  const oneYearLater = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

  if (existingBuyerProfile) {
    const prevDetails = existingBuyerProfile.categoryDetails && typeof existingBuyerProfile.categoryDetails === 'object'
      ? existingBuyerProfile.categoryDetails
      : {};

    // Annual plan activation/renewal: reset slots to configured sellerSlots and start fresh duration window
    await profileRepository.upsertBuyer(userId, {
      sellerSlotsLimit: configuredSlots,
      planExpiresAt: oneYearLater,
      categoryDetails: {
        ...prevDetails,
        planStartedAt: now.toISOString(),
      },
    });
  } else {
    const buyerUser = await userRepository.findById(userId);
    await profileRepository.upsertBuyer(userId, {
      buyerType: 'Individual',
      businessName: buyerUser?.name?.trim() || null,
      district: 'Tamil Nadu',
      sellerSlotsLimit: configuredSlots,
      planExpiresAt: oneYearLater,
      categoryDetails: {
        planStartedAt: now.toISOString(),
      },
    });
  }
};

const activateSellerPlanAccess = async (userId, paymentRecord, confirmedPaymentId) => {
  await userRepository.update(userId, {
    sellerOnboarded: true,
    sellerPaid: true,
  });
  await applicationRepository.promotePendingApplication(userId, 'SELLER', 'APPROVED');
  await applicationRepository.markSellerPaymentActivated(userId);
  console.log(`[PAYMENT] Activated SELLER account for user ${userId}. (sellerPaid=true, sellerOnboarded=true)`);

  const breakdownItems = Array.isArray(paymentRecord.metadata?.breakdown)
    ? paymentRecord.metadata.breakdown
    : [];
  let paidCategoryIds = breakdownItems
    .map((item) => item.id)
    .filter((id) => typeof id === 'string' && id.startsWith('cat_'));

  if (paidCategoryIds.length === 0) {
    const metaCats = Array.isArray(paymentRecord.metadata?.categories)
      ? paymentRecord.metadata.categories
      : [];
    const sellerProfile = await profileRepository.findSellerByUserId(userId).catch(() => null);
    const resolvedId = sellerProfile?.categoryDetails?.resolvedCategoryMapping?.resolvedCategoryId;
    const profileCats = Array.isArray(sellerProfile?.sellerType) ? sellerProfile.sellerType : [];
    const candidateTokens = [...metaCats, resolvedId, ...profileCats]
      .filter((v) => typeof v === 'string' && v.trim() && v.trim().toUpperCase() !== 'OTHER');
    if (candidateTokens.length > 0) {
      const allCats = await categoryRepository.findAllActiveWithPlans().catch(() => []);
      const normSet = new Set(candidateTokens.map((t) => String(t).trim().toLowerCase()));
      paidCategoryIds = allCats
        .filter(
          (c) =>
            normSet.has(String(c.id || '').toLowerCase()) ||
            normSet.has(String(c.name || '').toLowerCase())
        )
        .map((c) => c.id);
    }
  }

  if (paidCategoryIds.length > 0) {
    await sellerCategoryAccessRepo.grantCategoryAccess({
      userId,
      categoryIds: paidCategoryIds,
      paymentId: confirmedPaymentId,
      durationDays: 365,
    });
    console.log(`[PAYMENT] Unlocked ${paidCategoryIds.length} category(s) for seller ${userId}:`, paidCategoryIds);

    // Mark any matching APPROVED_FOR_PAYMENT unlock request(s) as PAID in DB
    const unlockReqs = await categoryRequestRepository.findUnlockRequestsByUserId(userId).catch(() => []);
    for (const reqRow of unlockReqs) {
      const targetId = reqRow.resolvedCategoryId || reqRow.businessContext?.targetCategoryId;
      if (targetId && paidCategoryIds.includes(targetId) && reqRow.businessContext?.stage !== 'PAID') {
        await categoryRequestRepository
          .updateRequestStateById(reqRow.id, {
            status: 'PAID',
            businessContext: {
              ...(reqRow.businessContext || {}),
              stage: 'PAID',
              paidAt: new Date().toISOString(),
              paymentId: confirmedPaymentId,
            },
          })
          .catch(() => {});
      }
    }
  }
};

/**
 * Shared helper: mark an existing order CONFIRMED in DB and activate Buyer/Seller access cleanly.
 */
const confirmOrderAndActivateRole = async (paymentRecord, { transactionId, signature = null, paymentMethod = 'RAZORPAY_ONLINE' }) => {
  const confirmedPayment = await paymentRepository.markPaymentConfirmed(paymentRecord.orderId, {
    transactionId,
    signature,
    paymentMethod,
  });

  if (paymentRecord.role === 'BUYER') {
    await activateBuyerPlanAccess(paymentRecord.userId, paymentRecord.planId, confirmedPayment.id);
    await applicationRepository.promotePendingApplication(paymentRecord.userId, 'BUYER', 'APPROVED');
    console.log(`[PAYMENT] Updated BUYER access (${paymentRecord.planId}) for user ${paymentRecord.userId}.`);
  } else if (paymentRecord.role === 'SELLER') {
    await activateSellerPlanAccess(paymentRecord.userId, paymentRecord, confirmedPayment.id);
  }

  return confirmedPayment;
};

/**
 * Service: Reconcile any CREATED/FAILED Razorpay orders for a user directly against Razorpay API.
 * Recovers missed client callbacks (e.g., failed attempt followed by in-modal retry or dropped network).
 */
const recentReconcileMap = new Map();

export const reconcilePendingPaymentsForUserService = async (userId, { force = false } = {}) => {
  if (!userId) return { success: true, reconciledCount: 0 };

  if (!force) {
    const lastCheckedAt = recentReconcileMap.get(userId) || 0;
    if (Date.now() - lastCheckedAt < 15000) {
      return { success: true, reconciledCount: 0, skipped: true };
    }
    recentReconcileMap.set(userId, Date.now());
  }

  const pendingOrders = await paymentRepository.findPendingGatewayOrdersByUserId(userId);
  if (!pendingOrders.length) {
    return { success: true, reconciledCount: 0 };
  }

  const cutoffMs = Date.now() - 24 * 60 * 60 * 1000;
  const recentOrders = pendingOrders
    .filter((o) => !o.createdAt || new Date(o.createdAt).getTime() >= cutoffMs)
    .slice(0, 5);

  let reconciledCount = 0;

  await Promise.all(
    recentOrders.map(async (record) => {
      if (!record?.orderId) return;
      try {
        const rzpPayments = await Promise.race([
          razorpayClient.orders.fetchPayments(record.orderId),
          new Promise((_, reject) => setTimeout(() => reject(new Error('RAZORPAY_FETCH_TIMEOUT')), 2500)),
        ]);
        const items = Array.isArray(rzpPayments?.items) ? rzpPayments.items : [];
        const captured = items.find((p) => String(p.status || '').toLowerCase() === 'captured');

        if (captured) {
          const claimedByOther = await paymentRepository.findByTransactionId(captured.id);
          if (claimedByOther && claimedByOther.orderId !== record.orderId) {
            return;
          }
          await confirmOrderAndActivateRole(record, {
            transactionId: captured.id,
            paymentMethod: captured.method || 'RAZORPAY_ONLINE',
          });
          reconciledCount += 1;
          console.log(`[PAYMENT RECONCILE] Confirmed captured Razorpay txn ${captured.id} for order ${record.orderId}`);
        } else if (record.status === 'CREATED') {
          const failedAttempt = items.find((p) => String(p.status || '').toLowerCase() === 'failed');
          if (failedAttempt) {
            await paymentRepository.markPaymentFailed(record.orderId, {
              transactionId: failedAttempt.id,
              failureReason: failedAttempt.error_description || failedAttempt.error_reason || 'PAYMENT_FAILED',
            });
          }
        }
      } catch (err) {
        console.warn(`[PAYMENT RECONCILE] Skipped order ${record.orderId}:`, err?.message || err);
      }
    })
  );

  return { success: true, reconciledCount };
};

/**
 * Service: Log a client-reported Razorpay payment failure against an order without blocking retries.
 */
export const recordPaymentFailureService = async ({ userId, orderId, paymentId, reason }) => {
  if (!userId || !orderId) return { success: true, recorded: false };

  const paymentRecord = await paymentRepository.findByOrderId(orderId);
  if (!paymentRecord || paymentRecord.userId !== userId || paymentRecord.status === 'CONFIRMED') {
    return { success: true, recorded: false };
  }

  await paymentRepository.markPaymentFailed(orderId, {
    transactionId: paymentId,
    failureReason: reason || 'PAYMENT_FAILED_CHECKOUT',
  });
  return { success: true, recorded: true };
};

/**
 * Format paise into decimal Rupee string (e.g. 36500 -> "365.00")
 * @param {number} paise
 * @returns {string}
 */
const formatRupees = (paise) => {
  return (Number(paise) / 100).toFixed(2);
};

/**
 * Service: List available active membership plans from Supabase PostgreSQL
 * @param {string} [role]
 * @returns {Promise<Array<object>>}
 */
export const getAvailablePlansService = async (role) => {
  await planRepository.ensureSellerSlotsColumn();
  const dbPlans = await planRepository.findAllActive(role);
  return dbPlans.map((plan) => ({
    id: plan.id,
    name: plan.name,
    role: plan.role,
    priceInPaise: plan.priceInPaise,
    amountRupees: formatRupees(plan.priceInPaise),
    currency: plan.currency,
    durationDays: plan.durationDays,
    sellerSlots:
      plan.sellerSlots != null
        ? Number(plan.sellerSlots)
        : String(plan.role || '').toUpperCase() === 'BUYER'
          ? 10
          : null,
    description: plan.description,
    features: plan.features,
  }));
};

/**
 * Service: Create Razorpay Order using authoritative plan fetched from Supabase PostgreSQL
 * @param {object} params
 * @param {string} params.userId
 * @param {string} [params.planId]
 * @param {Array<string>|string} [params.categories]
 * @returns {Promise<object>}
 */
export const createRazorpayOrderService = async ({ userId, planId, categories }) => {
  if (!userId) {
    const error = new Error('User authentication required. Unverified credentials rejected.');
    error.statusCode = 401;
    throw error;
  }

  // Reconcile any recent gateway-captured orders before creating a new order to avoid double billing
  await reconcilePendingPaymentsForUserService(userId, { force: true }).catch(() => null);

  // 1. Fetch user to check active status and role subscriptions
  const user = await userRepository.findById(userId);
  if (!user) {
    const error = new Error('User account not found.');
    error.statusCode = 404;
    throw error;
  }

  // Determine if this is a Buyer plan (initial annual pass or +10 sellers top-up)
  const requestedPlanId = String(planId || '').trim().toUpperCase();
  const isBuyerPlan =
    requestedPlanId === 'BUYER_ANNUAL' || requestedPlanId === 'BUYER_TOPUP_10';

  if (isBuyerPlan) {
    const buyerAccessState = await buyerRepository.getBuyerAccessState(userId);
    if (requestedPlanId === 'BUYER_TOPUP_10') {
      await ensureBuyerTopupPlanExists();
      const hasBuyerAccess = Boolean(user.buyerPaid || user.buyerOnboarded || buyerAccessState.profile);
      if (!hasBuyerAccess || buyerAccessState.isExpired) {
        const error = new Error('Your 1-year ₹365 Buyer plan has expired or is inactive. Please renew your ₹365 plan first.');
        error.statusCode = 403;
        error.code = 'BUYER_PLAN_EXPIRED';
        throw error;
      }
    }

    if (requestedPlanId === 'BUYER_ANNUAL') {
      if (user.buyerPaid && !buyerAccessState.isExpired) {
        const error = new Error('You already have an active 1-month Buyer membership. Duplicate payment rejected.');
        error.statusCode = 409;
        error.code = 'MEMBERSHIP_ALREADY_ACTIVE';
        throw error;
      }

      const buyerState = await profileRepository.getBuyerApprovalState(userId, user);
      if (!buyerState.hasBuyerProfile) {
        const error = new Error('Please submit your Buyer onboarding application before payment.');
        error.statusCode = 403;
        error.code = 'ONBOARDING_REQUIRED';
        throw error;
      }
      if (!buyerState.buyerApproved) {
        const blockedMsg =
          buyerState.buyerStatus === 'Rejected'
            ? 'Your buyer application was declined by Admin. Payment is not enabled.'
            : buyerState.buyerStatus === 'Suspended'
              ? 'Your buyer account is suspended by Admin.'
              : 'Your buyer profile is under Admin verification. Payment request will unlock once Admin approves.';
        const error = new Error(blockedMsg);
        error.statusCode = 403;
        error.code = 'ADMIN_VERIFICATION_PENDING';
        throw error;
      }

      const [latestCategoryRequest, buyerProfileSnapshot] = await Promise.all([
        categoryRequestRepository.findLatestBuyerByUserId(userId),
        profileRepository.findBuyerByUserId(userId),
      ]);
      let buyerResolvedAlready =
        Boolean(buyerProfileSnapshot?.categoryDetails?.resolvedCategoryMapping?.resolvedCategoryId) &&
        String(buyerProfileSnapshot?.buyerType || '').trim().toUpperCase() !== 'OTHER';

      if (
        !buyerResolvedAlready &&
        String(latestCategoryRequest?.status || '').toUpperCase() === 'PENDING' &&
        String(latestCategoryRequest?.businessContext?.role || '').toUpperCase() !== 'SELLER' &&
        buyerState.buyerApproved
      ) {
        const reqCatName = String(latestCategoryRequest?.requestedName || '').trim();
        const existingBuyerCat = reqCatName
          ? await categoryRepository.findDuplicateCategory({ name: reqCatName, role: 'buyer' }).catch(() => null)
          : null;
        if (existingBuyerCat) {
          await categoryRequestRepository.resolveById(latestCategoryRequest.id, {
            status: 'APPROVED_NEW',
            resolvedCategoryId: existingBuyerCat.id,
            resolvedCategoryName: existingBuyerCat.name,
            adminNotes: 'Auto-linked to approved buyer category.',
            resolvedBy: 'system',
          }).catch(() => {});
          await profileRepository.updateBuyerById(buyerProfileSnapshot.id, {
            buyerCategoryId: existingBuyerCat.id,
            buyerType: existingBuyerCat.name,
            status: 'Approved',
          }).catch(() => {});
          buyerResolvedAlready = true;
        }
      }

      if (
        !buyerResolvedAlready &&
        String(latestCategoryRequest?.status || '').toUpperCase() === 'PENDING' &&
        String(latestCategoryRequest?.businessContext?.role || '').toUpperCase() !== 'SELLER'
      ) {
        const error = new Error(
          'Your custom buyer classification request is still awaiting Admin review before payment.'
        );
        error.statusCode = 403;
        error.code = 'ADMIN_VERIFICATION_PENDING';
        throw error;
      }
    }

    const plan = await planRepository.findActiveById(requestedPlanId);
    if (!plan || !plan.isActive) {
      const error = new Error(`Invalid or inactive plan selected: ${planId}`);
      error.statusCode = 400;
      throw error;
    }

    const buyerCatSnapshot = await profileRepository.findBuyerByUserId(userId).catch(() => null);
    const resolvedBuyerCategories = Array.isArray(categories) && categories.length > 0
      ? categories
      : [
          buyerCatSnapshot?.categoryDetails?.resolvedCategoryMapping?.resolvedCategoryName ||
            buyerCatSnapshot?.buyerType ||
            'Buyer',
        ].filter(Boolean);

    const receipt = `rcpt_${userId.slice(0, 8)}_${Date.now()}`;
    let order;
    try {
      order = await razorpayClient.orders.create({
        amount: plan.priceInPaise,
        currency: plan.currency,
        receipt,
        notes: {
          userId,
          planId: plan.id,
          planName: plan.name,
          role: plan.role,
          categories: resolvedBuyerCategories.join(', '),
        },
      });
    } catch (rzpErr) {
      console.error('[RAZORPAY ERROR] Failed to create order:', rzpErr?.error?.description || rzpErr.message);
      const error = new Error('Failed to initialize payment gateway order. Please try again.');
      error.statusCode = 502;
      throw error;
    }

    const paymentId = `PAY_${Date.now()}_${crypto.randomInt(1000, 9999)}`;
    await paymentRepository.createPaymentRecord({
      id: paymentId,
      userId,
      orderId: order.id,
      amount: formatRupees(plan.priceInPaise),
      amountPaise: plan.priceInPaise,
      currency: plan.currency,
      role: plan.role,
      plan: plan.name,
      planId: plan.id,
      status: 'CREATED',
      metadata: {
        categories: resolvedBuyerCategories,
        buyerCategoryId: buyerCatSnapshot?.buyerCategoryId || null,
        buyerType: buyerCatSnapshot?.buyerType || null,
      },
    });

    return {
      success: true,
      orderId: order.id,
      amount: order.amount,
      amountRupees: formatRupees(order.amount),
      currency: order.currency,
      keyId: getRazorpayKeyId(),
      plan: {
        id: plan.id,
        name: plan.name,
        amount: Math.round(plan.priceInPaise / 100),
        amountRupees: formatRupees(plan.priceInPaise),
        description: plan.description,
      },
    };
  }
  // Seller Payment Flow (Verification-first: Admin must approve profile before payment order is permitted)
  const sellerState = await profileRepository.getSellerApprovalState(userId, user);
  if (!sellerState.hasSellerProfile) {
    const error = new Error('Please submit your Seller onboarding application before payment.');
    error.statusCode = 403;
    error.code = 'ONBOARDING_REQUIRED';
    throw error;
  }
  if (!sellerState.sellerApproved) {
    // Allow already-paid sellers paying for an Admin-approved category unlock request
    // even if a legacy unlock application accidentally set adminStatus to Pending Review.
    const requestedCatList = Array.isArray(categories)
      ? categories
      : typeof categories === 'string' && categories.trim()
        ? categories.split(',').map((s) => s.trim()).filter(Boolean)
        : [];
    let isApprovedUnlockPayment = false;
    if (requestedCatList.length > 0 && sellerState.sellerStatus !== 'Suspended' && sellerState.sellerStatus !== 'Rejected') {
      const unlockRows = await categoryRequestRepository.findUnlockRequestsByUserId(userId).catch(() => []);
      const reqLowerSet = new Set(requestedCatList.map((v) => String(v).trim().toLowerCase()));
      isApprovedUnlockPayment = unlockRows.some((r) => {
        const st = String(r.businessContext?.stage || r.status || '').toUpperCase();
        if (st !== 'APPROVED_FOR_PAYMENT') return false;
        const cid = String(r.resolvedCategoryId || '').trim().toLowerCase();
        const cname = String(r.resolvedCategoryName || r.requestedName || '').trim().toLowerCase();
        return (cid && reqLowerSet.has(cid)) || (cname && reqLowerSet.has(cname));
      });
    }
    if (!isApprovedUnlockPayment) {
      const blockedMsg =
        sellerState.sellerStatus === 'Rejected'
          ? 'Your seller application was declined by Admin. Payment is not enabled.'
          : sellerState.sellerStatus === 'Suspended'
            ? 'Your seller account is suspended by Admin.'
            : 'Your profile is under Admin verification. Payment request will unlock once Admin approves.';
      const error = new Error(blockedMsg);
      error.statusCode = 403;
      error.code = 'ADMIN_VERIFICATION_PENDING';
      throw error;
    }
  }

  // Block checkout only if seller still has an unresolved SELLER "Other" custom classification request
  const [sellerProfileSnapshot, latestSellerCategoryRequest] = await Promise.all([
    profileRepository.findSellerByUserId(userId),
    categoryRequestRepository.findLatestSellerByUserId(userId),
  ]);
  const latestCatReqStatus = String(latestSellerCategoryRequest?.status || '').toUpperCase();
  const latestCatReqResolved =
    (latestCatReqStatus === 'APPROVED_NEW' || latestCatReqStatus === 'MAPPED_EXISTING') &&
    Boolean(
      latestSellerCategoryRequest?.resolvedCategoryId ||
        latestSellerCategoryRequest?.resolvedCategoryName
    );
  const sellerResolvedAlready = Boolean(
    sellerProfileSnapshot?.categoryDetails?.resolvedCategoryMapping?.resolvedCategoryId ||
      latestCatReqResolved
  );
  const hasUnresolvedOtherToken =
    !sellerResolvedAlready &&
    Array.isArray(sellerProfileSnapshot?.sellerType) &&
    sellerProfileSnapshot.sellerType.some((t) => String(t).trim().toUpperCase() === 'OTHER');
  const isSellerCatReqPending = !sellerResolvedAlready && latestCatReqStatus === 'PENDING';
  if (hasUnresolvedOtherToken || isSellerCatReqPending) {
    const error = new Error(
      'Your custom classification request is still awaiting Admin review before payment.'
    );
    error.statusCode = 403;
    error.code = 'ADMIN_VERIFICATION_PENDING';
    throw error;
  }

  // 1. Resolve target categories from request or latest SELLER onboarding application
  let targetCategories = [];
  if (Array.isArray(categories) && categories.length > 0) {
    targetCategories = categories;
  } else if (typeof categories === 'string' && categories.trim()) {
    targetCategories = categories.split(',').map((s) => s.trim()).filter(Boolean);
  } else {
    // Zero Client Trust fallback: check user's latest submitted SELLER application
    const latestApp =
      (await applicationRepository.findLatestByUserIdAndRole(userId, 'SELLER')) ||
      (await applicationRepository.findLatestByUserId(userId));
    if (latestApp && String(latestApp.role).toUpperCase() === 'SELLER') {
      if (Array.isArray(latestApp.profilePayload?.selectedCategories) && latestApp.profilePayload.selectedCategories.length > 0) {
        targetCategories = latestApp.profilePayload.selectedCategories;
      } else if (Array.isArray(latestApp.profilePayload?.categoryIds) && latestApp.profilePayload.categoryIds.length > 0) {
        targetCategories = latestApp.profilePayload.categoryIds;
      } else if (Array.isArray(latestApp.profilePayload?.selectedSellerTypes) && latestApp.profilePayload.selectedSellerTypes.length > 0) {
        targetCategories = latestApp.profilePayload.selectedSellerTypes;
      } else if (latestApp.subType) {
        targetCategories = String(latestApp.subType).split(',').map((s) => s.trim()).filter(Boolean);
      }
    }
  }

  // Strip unresolved "OTHER" tokens and fall back to resolved seller_profiles categories
  targetCategories = targetCategories.filter(
    (t) => String(t || '').trim() && String(t || '').trim().toUpperCase() !== 'OTHER'
  );
  if (targetCategories.length === 0) {
    const resolvedId =
      sellerProfileSnapshot?.categoryDetails?.resolvedCategoryMapping?.resolvedCategoryId ||
      (latestCatReqResolved ? latestSellerCategoryRequest?.resolvedCategoryId : null);
    const resolvedName =
      sellerProfileSnapshot?.categoryDetails?.resolvedCategoryMapping?.resolvedCategoryName ||
      (latestCatReqResolved ? latestSellerCategoryRequest?.resolvedCategoryName : null);
    if (resolvedId) targetCategories.push(resolvedId);
    else if (resolvedName) targetCategories.push(resolvedName);
    if (Array.isArray(sellerProfileSnapshot?.sellerType)) {
      sellerProfileSnapshot.sellerType.forEach((t) => {
        if (t && String(t).trim().toUpperCase() !== 'OTHER' && !targetCategories.includes(t)) {
          targetCategories.push(t);
        }
      });
    }
  }

  // 2. Match target categories against unified product_categories table
  const allActiveCategories = await categoryRepository.findAllActiveWithPlans();
  const normalizedTargetSet = new Set(
    targetCategories.map((c) => String(c || '').trim().toLowerCase()).filter(Boolean)
  );

  let matchedCategories = allActiveCategories.filter((cat) => {
    const idMatch = normalizedTargetSet.has(String(cat.id || '').trim().toLowerCase());
    const nameMatch = normalizedTargetSet.has(String(cat.name || '').trim().toLowerCase());
    return idMatch || nameMatch;
  });

  // 3. Duplicate protection: filter out categories the seller has ALREADY unlocked
  const alreadyUnlocked = await sellerCategoryAccessRepo.findActiveBySellerId(userId);
  const unlockedIdSet = new Set(alreadyUnlocked.map((u) => u.categoryId));

  if (matchedCategories.length > 0) {
    matchedCategories = matchedCategories.filter((cat) => !unlockedIdSet.has(cat.id));
    if (matchedCategories.length === 0) {
      const error = new Error('You have already unlocked all selected categories.');
      error.statusCode = 409;
      error.code = 'CATEGORIES_ALREADY_UNLOCKED';
      throw error;
    }
  } else if (user.sellerPaid) {
    // Only block if no new categories were requested AND seller already paid
    const error = new Error('You already have an active Seller membership. Duplicate payment rejected.');
    error.statusCode = 409;
    error.code = 'MEMBERSHIP_ALREADY_ACTIVE';
    throw error;
  }

  let totalAmountPaise = 0;
  let currency = 'INR';
  let planName = '';
  let resolvedPlanId = null;
  let breakdown = [];

  if (matchedCategories.length > 0) {
    // Strictly calculate price based on each category's plan_id price fetched from membership_plans
    totalAmountPaise = matchedCategories.reduce((sum, c) => {
      const price = Number(c.priceInPaise);
      if (isNaN(price) || price <= 0) {
        throw new Error(`Invalid pricing configured in database for category: ${c.name || c.id}`);
      }
      return sum + price;
    }, 0);
    currency = matchedCategories[0].currency || 'INR';
    const categoryNames = matchedCategories.map((c) => c.name).join(', ');
    planName = `Seller Membership (${matchedCategories.length} Categories: ${categoryNames})`;
    resolvedPlanId = matchedCategories.length === 1 ? matchedCategories[0].planId : 'SELLER_CUSTOM';
    breakdown = matchedCategories.map((c) => ({
      id: c.id,
      name: c.name,
      planId: c.planId,
      priceInPaise: Number(c.priceInPaise),
      amountRupees: formatRupees(Number(c.priceInPaise)),
    }));
  } else {
    // Fallback: strictly fetch default plan pricing from public.membership_plans in database
    const defaultPlan = planId
      ? await planRepository.findActiveById(planId)
      : await planRepository.getDefaultPlan('SELLER');

    if (!defaultPlan || !defaultPlan.isActive) {
      const error = new Error(`No active membership plan found in database for role SELLER`);
      error.statusCode = 400;
      throw error;
    }
    totalAmountPaise = defaultPlan.priceInPaise;
    currency = defaultPlan.currency;
    planName = defaultPlan.name;
    resolvedPlanId = defaultPlan.id;
    breakdown = [
      {
        id: defaultPlan.id,
        code: defaultPlan.id,
        name: defaultPlan.name,
        planId: defaultPlan.id,
        priceInPaise: defaultPlan.priceInPaise,
        amountRupees: formatRupees(defaultPlan.priceInPaise),
      },
    ];
  }

  const receipt = `rcpt_${userId.slice(0, 8)}_${Date.now()}`;

  // 4. Call Razorpay API to generate order with database-governed price
  let order;
  try {
    order = await razorpayClient.orders.create({
      amount: totalAmountPaise,
      currency,
      receipt,
      notes: {
        userId,
        planId: resolvedPlanId,
        planName,
        categoryCount: matchedCategories.length || 1,
        categories: matchedCategories.map((c) => c.name).join(', ') || 'Default Seller',
      },
    });
  } catch (rzpErr) {
    console.error('[RAZORPAY ERROR] Failed to create order:', rzpErr?.error?.description || rzpErr.message);
    const error = new Error('Failed to initialize payment gateway order. Please try again.');
    error.statusCode = 502;
    throw error;
  }

  // 5. Persist order in database with status 'CREATED' and itemized breakdown
  const paymentId = `PAY_${Date.now()}_${crypto.randomInt(1000, 9999)}`;
  await paymentRepository.createPaymentRecord({
    id: paymentId,
    userId,
    orderId: order.id,
    amount: formatRupees(totalAmountPaise),
    amountPaise: totalAmountPaise,
    currency,
    role: 'SELLER',
    plan: planName,
    planId: resolvedPlanId,
    status: 'CREATED',
    metadata: {
      categoryCount: matchedCategories.length || 1,
      breakdown,
      categories: matchedCategories.map((c) => c.name),
    },
  });

  console.log(`[PAYMENT] Created Razorpay order ${order.id} for user ${userId} (${order.amount} paise, ${breakdown.length} categories)`);

  return {
    success: true,
    orderId: order.id,
    amount: order.amount,
    amountRupees: formatRupees(order.amount),
    currency: order.currency,
    keyId: getRazorpayKeyId(),
    categoryCount: breakdown.length,
    breakdown,
    plan: {
      id: resolvedPlanId,
      name: planName,
      amount: Math.round(totalAmountPaise / 100),
      amountRupees: formatRupees(totalAmountPaise),
    },
  };
};

/**
 * Service: Cryptographically verify Razorpay payment signature and confirm membership
 * @param {object} params
 * @param {string} params.userId
 * @param {string} params.razorpayOrderId
 * @param {string} params.razorpayPaymentId
 * @param {string} params.razorpaySignature
 * @param {string} [params.paymentMethod]
 * @returns {Promise<object>}
 */
export const verifyRazorpayPaymentService = async ({
  userId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  paymentMethod,
}) => {
  if (!userId) {
    const error = new Error('User authentication required. Unverified credentials rejected.');
    error.statusCode = 401;
    throw error;
  }

  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    const error = new Error('Missing required payment parameters: order ID, payment ID, and signature are required.');
    error.statusCode = 400;
    throw error;
  }

  // 1. Query order record in database
  const paymentRecord = await paymentRepository.findByOrderId(razorpayOrderId);
  if (!paymentRecord) {
    const error = new Error(`Order ${razorpayOrderId} not found in database records.`);
    error.statusCode = 404;
    throw error;
  }

  // 2. Identity Pinning: Ensure the authenticated user owns this order
  if (paymentRecord.userId !== userId) {
    console.warn(`[SECURITY ALERT] User ${userId} attempted to verify order ${razorpayOrderId} owned by ${paymentRecord.userId}`);
    const error = new Error('Unauthorized: Payment order does not belong to the authenticated user.');
    error.statusCode = 403;
    throw error;
  }

  // 3. Idempotency Check: If already confirmed, return success immediately
  if (paymentRecord.status === 'CONFIRMED') {
    const accessState = paymentRecord.role === 'BUYER'
      ? await buyerRepository.getBuyerAccessState(userId).catch(() => null)
      : null;
    return {
      success: true,
      message: 'Payment has already been verified and confirmed.',
      ...(accessState ? { accessState } : {}),
      payment: {
        id: paymentRecord.id,
        orderId: paymentRecord.orderId,
        transactionId: paymentRecord.transactionId,
        amount: paymentRecord.amount,
        plan: paymentRecord.plan,
        role: paymentRecord.role,
        status: paymentRecord.status,
        paidAt: paymentRecord.paidAt,
      },
    };
  }

  // 4. Replay Attack Defense: Check if this payment ID was already used for a different order
  const existingPaymentWithTxn = await paymentRepository.findByTransactionId(razorpayPaymentId);
  if (existingPaymentWithTxn && existingPaymentWithTxn.orderId !== razorpayOrderId) {
    console.warn(`[SECURITY ALERT] Payment ID ${razorpayPaymentId} already claimed by order ${existingPaymentWithTxn.orderId}. Replay rejected.`);
    const error = new Error('This payment ID has already been processed and confirmed for an existing order.');
    error.statusCode = 409;
    error.code = 'PAYMENT_ALREADY_USED';
    throw error;
  }

  // 5. Strict Constant-Time Cryptographic HMAC-SHA256 Signature Verification
  // Pre-hashed comparison eliminates timing side-channels and buffer length discrepancies
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) {
    throw new Error('[SECURITY FATAL] RAZORPAY_KEY_SECRET is not configured in environment variables.');
  }

  const isAuthentic = verifyRazorpayPaymentSignature({
    orderId: razorpayOrderId,
    paymentId: razorpayPaymentId,
    signature: razorpaySignature,
    secret,
  });

  if (!isAuthentic) {
    console.warn(`[PAYMENT SECURITY] Invalid signature submitted for order ${razorpayOrderId}`);
    await paymentRepository.markPaymentFailed(razorpayOrderId, { failureReason: 'INVALID_SIGNATURE' });
    const error = new Error('Invalid payment signature. Verification failed.');
    error.statusCode = 400;
    throw error;
  }

  // 5. Update payment status to CONFIRMED & activate Buyer/Seller access atomically
  const confirmedPayment = await confirmOrderAndActivateRole(paymentRecord, {
    transactionId: razorpayPaymentId,
    signature: razorpaySignature,
    paymentMethod: paymentMethod || 'UPI',
  });

  console.log(`[PAYMENT] Confirmed payment ${confirmedPayment.id} for user ${userId}. Txn: ${razorpayPaymentId}`);

  const invoiceNumber = `INV-US-${new Date().getFullYear()}-${confirmedPayment.id.slice(-6).toUpperCase()}`;
  const accessState = paymentRecord.role === 'BUYER'
    ? await buyerRepository.getBuyerAccessState(userId).catch(() => null)
    : null;

  return {
    success: true,
    message: paymentRecord.role === 'BUYER'
      ? 'Payment verified successfully. Buyer account activated.'
      : 'Payment verified and membership confirmed successfully.',
    invoiceNumber,
    paymentId: razorpayPaymentId,
    ...(accessState ? { accessState } : {}),
    payment: {
      id: confirmedPayment.id,
      orderId: confirmedPayment.orderId,
      transactionId: confirmedPayment.transactionId,
      amount: confirmedPayment.amount,
      plan: confirmedPayment.plan,
      role: confirmedPayment.role,
      status: confirmedPayment.status,
      paidAt: confirmedPayment.paidAt,
    },
  };
};

/**
 * Service: Process Razorpay Webhook Event (Server-to-Server)
 * @param {object} params
 * @param {Buffer|string} params.rawBody
 * @param {string} params.signature
 * @param {object} params.body
 * @returns {Promise<object>}
 */
export const processRazorpayWebhookService = async ({ rawBody, signature, body }) => {
  if (!signature) {
    const error = new Error('Missing x-razorpay-signature header in webhook request.');
    error.statusCode = 400;
    throw error;
  }

  // 1. Strict Constant-Time Cryptographic Webhook Signature Verification
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || (
    process.env.NODE_ENV !== 'production' ? process.env.RAZORPAY_KEY_SECRET : ''
  );
  if (!webhookSecret) {
    throw new Error('[SECURITY FATAL] RAZORPAY_WEBHOOK_SECRET is not configured in environment variables.');
  }

  const isAuthentic = verifyRazorpayWebhookSignature({
    rawBody,
    signature,
    secret: webhookSecret,
  });

  if (!isAuthentic) {
    console.warn('[WEBHOOK SECURITY] Invalid webhook signature received from remote server.');
    const error = new Error('Invalid webhook signature. Request rejected.');
    error.statusCode = 400;
    throw error;
  }

  const event = body?.event;
  const eventPayload = body?.payload;

  console.log(`[WEBHOOK] Received authenticated Razorpay event: ${event}`);

  // Handle successful payment events
  if (event === 'order.paid' || event === 'payment.captured') {
    const paymentEntity = eventPayload?.payment?.entity;
    const orderEntity = eventPayload?.order?.entity;

    const orderId = paymentEntity?.order_id || orderEntity?.id;
    const paymentId = paymentEntity?.id;
    const method = paymentEntity?.method || 'UPI';

    if (!orderId) {
      console.warn(`[WEBHOOK] Event ${event} received without order_id.`);
      return { success: true, message: 'Event ignored: no order_id found.' };
    }

    const paymentRecord = await paymentRepository.findByOrderId(orderId);
    if (!paymentRecord) {
      console.warn(`[WEBHOOK] Order ${orderId} not found in database records.`);
      return { success: true, message: 'Order not tracked in local database.' };
    }

    // Idempotency: If already confirmed, acknowledge receipt cleanly
    if (paymentRecord.status === 'CONFIRMED') {
      console.log(`[WEBHOOK] Order ${orderId} already confirmed. Skipping redundant processing.`);
      return { success: true, message: 'Order already confirmed.' };
    }

    // Confirm order and auto-activate buyer or seller access via webhook
    let confirmedPayment = null;
    try {
      confirmedPayment = await confirmOrderAndActivateRole(paymentRecord, {
        transactionId: paymentId || `txn_${Date.now()}`,
        signature,
        paymentMethod: method,
      });
      console.log(`[WEBHOOK] ${paymentRecord.role} account ${paymentRecord.userId} confirmed via webhook.`);
    } catch (userErr) {
      console.warn(`[WEBHOOK] Failed to confirm payment ${orderId}:`, userErr.message);
    }

    return {
      success: true,
      message: 'Payment confirmed via webhook.',
      paymentId: confirmedPayment?.id || paymentRecord.id,
      orderId,
    };
  }

  // Handle payment failure event
  if (event === 'payment.failed') {
    const paymentEntity = eventPayload?.payment?.entity;
    const orderId = paymentEntity?.order_id;
    if (orderId) {
      await paymentRepository.markPaymentFailed(orderId, {
        failureReason: paymentEntity?.error_description || 'PAYMENT_FAILED_GATEWAY',
      });
      console.log(`[WEBHOOK] Marked order ${orderId} as FAILED based on gateway notification.`);
    }
  }

  return { success: true, message: `Event ${event} acknowledged.` };
};

/**
 * Service: Process & Record Payment (Legacy / Direct fallback)
 */
export const processPaymentService = async ({
  paymentRecord = {},
  reviewRequest = {},
  userId: directUserId,
  transactionId: directTxnId,
  amount: directAmount,
  role: directRole,
  plan: directPlan,
  paymentMethod: directMethod,
  user,
} = {}) => {
  const userId = user?.id || directUserId;

  if (!userId) {
    const error = new Error('User authentication required for payment. Unverified credentials rejected.');
    error.statusCode = 401;
    throw error;
  }

  // SECURITY (C-01): Block unverified direct payment activation.
  // All buyer/seller self-service payments MUST go through Razorpay signature verification
  // (/api/v1/payments/verify) or HMAC-authenticated webhooks (/api/v1/payments/webhook).
  const isAdminCaller = Boolean(
    user?.isAdmin === true ||
    ['ADMINISTRATOR', 'ADMIN', 'SUPER_ADMIN'].includes(String(user?.role || '').toUpperCase())
  );
  if (!isAdminCaller) {
    const error = new Error(
      'Direct unverified payment activation is disabled. Please complete payment through Razorpay checkout verification.'
    );
    error.statusCode = 403;
    error.code = 'DIRECT_PAYMENT_DISABLED';
    throw error;
  }

  const paymentId =
    paymentRecord.id ||
    reviewRequest.paymentId ||
    `PAY_${crypto.randomInt(100000, 999999)}`;

  const transactionId =
    paymentRecord.transactionId ||
    reviewRequest.transactionId ||
    directTxnId ||
    `TXN_${crypto.randomInt(100000, 999999)}`;

  let rawAmount =
    paymentRecord.totalAmount ||
    paymentRecord.baseAmount ||
    reviewRequest.amount ||
    directAmount;

  if (!rawAmount) {
    const roleForPlan = String(paymentRecord.role || reviewRequest.role || directRole || 'SELLER').toUpperCase();
    const defaultPlan = await planRepository.getDefaultPlan(roleForPlan);
    rawAmount = defaultPlan ? (defaultPlan.priceInPaise / 100).toFixed(2) : 0;
  }

  const numericAmount = parseFloat(rawAmount).toFixed(2);
  const normalizedRole = String(
    paymentRecord.role || reviewRequest.role || directRole || 'BUYER'
  ).toUpperCase();

  const plan = String(
    paymentRecord.planName ||
    paymentRecord.planId ||
    reviewRequest.planName ||
    directPlan ||
    'Verified Membership Plan'
  ).slice(0, 100);

  const paymentMethod = String(
    paymentRecord.paymentMethod ||
    reviewRequest.paymentMethod ||
    directMethod ||
    'UPI'
  ).slice(0, 50);

  const status = String(
    paymentRecord.paymentStatus || reviewRequest.reviewStatus || 'CONFIRMED'
  ).slice(0, 30);

  const savedPayment = await paymentRepository.create({
    id: paymentId,
    userId,
    transactionId,
    amount: numericAmount,
    role: normalizedRole,
    paymentMethod,
    plan,
    status,
    paidAt: new Date(),
  });

  if (status === 'CONFIRMED' || status === 'SUCCESS') {
    try {
      if (normalizedRole === 'BUYER') {
        await userRepository.update(userId, {
          buyerOnboarded: true,
          buyerPaid: true,
        });
        console.log(`[PAYMENT] Activated BUYER account for user ${userId}. (buyerPaid=true, buyerOnboarded=true)`);
      } else if (normalizedRole === 'SELLER') {
        await userRepository.update(userId, {
          sellerOnboarded: true,
          sellerPaid: true,
        });
        console.log(`[PAYMENT] Activated SELLER account for user ${userId}. (sellerPaid=true, sellerOnboarded=true)`);
      }
    } catch (userErr) {
      console.warn(`[PAYMENT] Failed to update onboarding status for user ${userId}:`, userErr.message);
    }
  }

  console.log(`[PAYMENT] Recorded direct payment ${savedPayment.id} for user ${userId}: amount=${numericAmount}`);

  return {
    success: true,
    message: 'Payment recorded successfully.',
    payment: {
      id: savedPayment.id,
      transactionId: savedPayment.transactionId,
      amount: savedPayment.amount,
      plan: savedPayment.plan,
      role: savedPayment.role,
      status: savedPayment.status,
      paidAt: savedPayment.paidAt,
    },
  };
};

/**
 * Service: Fetch authenticated user's payment history from PostgreSQL
 * @param {string} userId
 * @returns {Promise<object>}
 */
export const getPaymentHistoryService = async (userId) => {
  if (!userId) {
    const error = new Error('User authentication required.');
    error.statusCode = 401;
    throw error;
  }

  await reconcilePendingPaymentsForUserService(userId).catch(() => null);
  const rows = await paymentRepository.findByUserId(userId);
  return {
    success: true,
    data: rows.map((p) => ({
      id: p.id,
      orderId: p.orderId,
      transactionId: p.transactionId || p.orderId || p.id,
      amount: Number(p.amount || 0),
      amountPaise: p.amountPaise,
      currency: p.currency,
      role: p.role,
      paymentMethod: p.paymentMethod,
      plan: p.plan,
      planId: p.planId,
      status: p.status,
      metadata: p.metadata || {},
      paidAt: p.paidAt,
      createdAt: p.createdAt,
    })),
  };
};