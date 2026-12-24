import crypto from 'crypto';
import { eq, desc, and, ne } from 'drizzle-orm';
import { db } from '../config/db.js';
import { enquiries, products, payments, users } from '../models/schema.js';
import * as onboardingService from '../services/onboarding.service.js';
import * as profileRepository from '../repositories/profile.repository.js';
import * as otpRepository from '../repositories/otp.repository.js';
import * as userRepository from '../repositories/user.repository.js';
import { sendOtpSms } from '../services/sms.service.js';
import { assertAuthenticated, assertAuthorized } from '../utils/authGuard.js';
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

    const rangeParam = typeof req.query?.range === 'string' ? req.query.range : '7D';
    const tzOffsetParam =
      req.query?.tzOffset !== undefined && req.query?.tzOffset !== ''
        ? Number(req.query.tzOffset)
        : undefined;

    const result = await onboardingService.getSellerDashboardService(authUser.id, {
      range: rangeParam,
      tzOffset: Number.isFinite(tzOffsetParam) ? tzOffsetParam : undefined,
    });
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

const normalizePhone10 = (raw) => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length >= 10) return digits.slice(-10);
  return '';
};

const hashMobileOtp = (phone10, otp) =>
  crypto.createHash('sha256').update(`${phone10}:${String(otp).trim()}`).digest('hex');

const MAX_MOBILE_RESEND_ATTEMPTS = 5;
const MOBILE_RESEND_LOCKOUT_MS = 24 * 60 * 60 * 1000;

/**
 * Controller: Send 6-digit SMS OTP to Seller Mobile Number
 * @route POST /api/v1/seller/mobile/send-otp
 */
export const sendSellerPhoneOtp = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const liveUser = await userRepository.findById(authUser.id);
    if (!liveUser) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.',
      });
    }

    const phone10 = normalizePhone10(req.body?.phone || liveUser.mobile || authUser.mobile);
    if (!/^[6-9]\d{9}$/.test(phone10)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid 10-digit Indian mobile number.',
      });
    }

    const [conflict] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.mobile, phone10), ne(users.id, authUser.id)))
      .limit(1);
    if (conflict) {
      return res.status(409).json({
        success: false,
        message: 'This mobile number is already registered with another account.',
      });
    }

    const [active, latestMobileOtp] = await Promise.all([
      otpRepository.findActiveByUserId(authUser.id, 'MOBILE_VERIFICATION'),
      otpRepository.findLatestByUserId(authUser.id, 'MOBILE_VERIFICATION'),
    ]);

    const nowMs = Date.now();
    const unverifiedLatest =
      latestMobileOtp && latestMobileOtp.status !== 'VERIFIED' ? latestMobileOtp : null;
    const lastResentMs = unverifiedLatest
      ? new Date(unverifiedLatest.lastResentAt || unverifiedLatest.createdAt).getTime()
      : 0;
    const timeSinceLastMs = lastResentMs ? nowMs - lastResentMs : Infinity;

    if (
      unverifiedLatest &&
      Number(unverifiedLatest.resendAttempts || 0) >= MAX_MOBILE_RESEND_ATTEMPTS &&
      timeSinceLastMs < MOBILE_RESEND_LOCKOUT_MS
    ) {
      const remainingMinutes = Math.ceil((MOBILE_RESEND_LOCKOUT_MS - timeSinceLastMs) / (60 * 1000));
      const remainingHours = Math.ceil(remainingMinutes / 60);
      const timeText =
        remainingMinutes > 60 ? `${remainingHours} hour(s)` : `${remainingMinutes} minute(s)`;
      return res.status(429).json({
        success: false,
        message: `Maximum mobile OTP resend attempts (${MAX_MOBILE_RESEND_ATTEMPTS}) reached. Please wait ${timeText} before trying again.`,
      });
    }

    if (active?.lastResentAt) {
      const elapsedSec = Math.floor((nowMs - new Date(active.lastResentAt).getTime()) / 1000);
      if (elapsedSec < 15) {
        return res.status(429).json({
          success: false,
          message: `Please wait ${15 - elapsedSec}s before requesting another OTP.`,
        });
      }
    }

    const nextResendAttempts =
      !unverifiedLatest || timeSinceLastMs >= MOBILE_RESEND_LOCKOUT_MS
        ? 0
        : Number(unverifiedLatest.resendAttempts || 0) + 1;

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = hashMobileOtp(phone10, otp);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    // Send SMS first so failed delivery never writes stale pending OTP records
    const smsResult = await sendOtpSms({ phone10, otp });

    // Only expire genuinely timed-out OTP rows so slightly delayed SMSes from recent clicks remain valid
    await otpRepository.expireTimedOutPending(authUser.id, 'MOBILE_VERIFICATION');
    const otpId = `otp_${crypto.randomUUID().slice(0, 16)}`;
    await otpRepository.create({
      id: otpId,
      userId: authUser.id,
      email: liveUser.email || authUser.email || `${authUser.id}@mobile.local`,
      otpHash,
      otpType: 'MOBILE_VERIFICATION',
      resendAttempts: nextResendAttempts,
      lastResentAt: new Date(),
      status: 'PENDING',
      expiresAt,
    });

    return res.status(200).json({
      success: true,
      message: `OTP sent to +91 ${phone10} via ${smsResult?.provider || 'SMS'}. Enter the 6-digit code to verify.`,
      phone: phone10,
      resendAttempts: nextResendAttempts,
      maxResendAttempts: MAX_MOBILE_RESEND_ATTEMPTS,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to send mobile OTP.',
    });
  }
};

/**
 * Controller: Verify 6-digit SMS OTP and mark Seller Mobile as verified
 * @route POST /api/v1/seller/mobile/verify-otp
 */
export const verifySellerPhoneOtp = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const liveUser = await userRepository.findById(authUser.id);
    if (!liveUser) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.',
      });
    }

    const phone10 = normalizePhone10(req.body?.phone || liveUser.mobile || authUser.mobile);
    const code = String(req.body?.otp || req.body?.code || '').replace(/\D/g, '').trim();

    if (!/^[6-9]\d{9}$/.test(phone10)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid 10-digit Indian mobile number.',
      });
    }
    if (code.length !== 6) {
      return res.status(400).json({
        success: false,
        message: 'Please enter the 6-digit OTP.',
      });
    }

    const [conflict] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.mobile, phone10), ne(users.id, authUser.id)))
      .limit(1);
    if (conflict) {
      return res.status(409).json({
        success: false,
        message: 'This mobile number is already registered with another account.',
      });
    }

    const nowMs = Date.now();
    const pendingRecords = await otpRepository.findAllPendingByUserId(
      authUser.id,
      'MOBILE_VERIFICATION',
      5
    );
    const unexpiredRecords = pendingRecords.filter(
      (r) => r?.expiresAt && new Date(r.expiresAt).getTime() >= nowMs
    );

    if (pendingRecords.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No active OTP found. Please request a new OTP.',
      });
    }

    if (unexpiredRecords.length === 0) {
      await otpRepository.markPreviousPendingAsExpired(authUser.id, 'MOBILE_VERIFICATION');
      return res.status(400).json({
        success: false,
        message: 'OTP has expired. Please request a new OTP.',
      });
    }

    const latestRecord = unexpiredRecords[0];
    const attempts = Number(latestRecord?.verificationAttempts || 0);
    if (attempts >= 5) {
      await otpRepository.markPreviousPendingAsExpired(authUser.id, 'MOBILE_VERIFICATION');
      return res.status(429).json({
        success: false,
        message: 'Too many invalid attempts. Please request a new OTP.',
      });
    }

    const expectedHash = hashMobileOtp(phone10, code);
    const matchedRecord = unexpiredRecords.find((r) => r.otpHash === expectedHash) || null;

    if (!matchedRecord) {
      await otpRepository.updateVerificationAttempt(latestRecord.id, attempts + 1);
      return res.status(400).json({
        success: false,
        message: 'Invalid OTP. Please check the SMS and try again.',
      });
    }

    await otpRepository.markAsVerified(matchedRecord.id);
    // Consume all other pending mobile OTPs for this user so no OTP can ever be reused
    await otpRepository.markPreviousPendingAsExpired(authUser.id, 'MOBILE_VERIFICATION');

    const [updatedUserRow] = await db
      .update(users)
      .set({
        mobile: phone10,
        phoneVerified: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, authUser.id))
      .returning({
        id: users.id,
        mobile: users.mobile,
        phoneVerified: users.phoneVerified,
      });

    if (!updatedUserRow) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.',
      });
    }

    const sellerProfile = await profileRepository.findSellerByUserId(authUser.id);
    if (sellerProfile) {
      const prevDetails =
        sellerProfile.categoryDetails && typeof sellerProfile.categoryDetails === 'object'
          ? sellerProfile.categoryDetails
          : {};
      await profileRepository.upsertSeller(authUser.id, {
        categoryDetails: {
          ...prevDetails,
          phoneVerified: true,
          verifiedPhone: phone10,
          phoneVerifiedAt: new Date().toISOString(),
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Mobile number verified successfully.',
      phone: updatedUserRow.mobile || phone10,
      phoneVerified: Boolean(updatedUserRow.phoneVerified),
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to verify mobile OTP.',
    });
  }
};