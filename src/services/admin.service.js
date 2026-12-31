import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import * as adminRepository from '../repositories/admin.repository.js';
import * as userRepository from '../repositories/user.repository.js';
import * as profileRepository from '../repositories/profile.repository.js';
import * as categoryRepository from '../repositories/category.repository.js';
import * as paymentRepository from '../repositories/payment.repository.js';
import * as categoryRequestRepository from '../repositories/categoryRequest.repository.js';
import * as applicationRepository from '../repositories/application.repository.js';
import * as planRepository from '../repositories/plan.repository.js';
import * as categoryService from './category.service.js';
import { extractSellerComplianceFromDetails } from '../utils/sellerCompliance.js';
import { signObjectUrlsDeep } from '../utils/storageSigner.js';

const buildInvoiceNumber = (paymentRow) => {
  if (!paymentRow?.id) return null;
  const year = new Date(paymentRow.paidAt || paymentRow.createdAt || Date.now()).getFullYear();
  return `INV-US-${year}-${String(paymentRow.id).slice(-6).toUpperCase()}`;
};

const resolveMemberPaymentDetails = (allPayments = [], userId, role, isPaidFlag = false) => {
  const targetRole = String(role || '').toUpperCase();
  const userPayments = allPayments.filter(
    (p) => p.userId === userId && String(p.role || '').toUpperCase() === targetRole
  );
  const confirmed = userPayments.filter((p) => {
    const st = String(p.status || '').toUpperCase();
    return st === 'CONFIRMED' || st === 'SUCCESS';
  });

  if (confirmed.length > 0) {
    const latest = confirmed[0];
    const totalAmount = confirmed.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const displayAmount = Math.round(totalAmount > 0 ? totalAmount : Number(latest.amount || 0));
    const invoiceNumber = buildInvoiceNumber(latest);
    return {
      isPaid: true,
      amount: displayAmount,
      transactionId: latest.transactionId || latest.orderId || latest.id,
      invoiceNumber,
      paymentMethod: latest.paymentMethod || 'Razorpay',
      paidAt: latest.paidAt || latest.createdAt || null,
      planName: latest.plan || (targetRole === 'BUYER' ? 'Verified Buyer Plan' : 'Seller Membership'),
      subscriptionLabel:
        displayAmount > 0 ? `Active (₹${displayAmount}/Yr)` : 'Active Membership',
      payment: {
        id: latest.id,
        orderId: latest.orderId || null,
        transactionId: latest.transactionId || latest.orderId || latest.id,
        invoiceNumber,
        amount: displayAmount,
        planName: latest.plan || (targetRole === 'BUYER' ? 'Verified Buyer Plan' : 'Seller Membership'),
        paymentMethod: latest.paymentMethod || 'Razorpay',
        status: 'SUCCESS',
        paidAt: latest.paidAt || latest.createdAt || null,
      },
    };
  }

  const latestAttempt = userPayments[0] || null;
  const isActuallyPaid = Boolean(isPaidFlag);
  const attemptAmount = latestAttempt ? Math.round(Number(latestAttempt.amount || 0)) : null;
  return {
    isPaid: isActuallyPaid,
    amount: isActuallyPaid ? attemptAmount : null,
    transactionId: null,
    invoiceNumber: null,
    paymentMethod: null,
    paidAt: null,
    planName: latestAttempt?.plan || null,
    subscriptionLabel: isActuallyPaid
      ? attemptAmount
        ? `Active (₹${attemptAmount}/Yr)`
        : 'Active Membership'
      : 'Payment Pending',
    payment: isActuallyPaid
      ? {
          status: 'SUCCESS',
          amount: attemptAmount,
          planName: latestAttempt?.plan || 'Active Membership',
          paymentMethod: latestAttempt?.paymentMethod || 'Razorpay',
        }
      : {
          status: latestAttempt?.status || 'PENDING',
          amount: attemptAmount,
          planName: latestAttempt?.plan || null,
        },
  };
};

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('[SECURITY FATAL] JWT_SECRET is not configured in environment variables.');
}

const ADMIN_JWT_EXPIRES_IN = '24h';
const ALLOWED_ADMIN_ROLES = ['ADMIN', 'SUPER_ADMIN', 'Administrator'];

/**
 * Service: Authenticate Administrator
 * Validates credentials against public.admin_users and issues a 24-hour admin JWT token.
 * @param {object} input
 * @param {string} input.email
 * @param {string} input.password
 * @returns {Promise<object>} Admin auth response matching frontend specification
 */
export const adminLoginService = async ({ email, password } = {}) => {
  // 1. Validate inputs
  if (!email || !password) {
    const error = new Error('Email and password are required.');
    error.statusCode = 400;
    throw error;
  }

  const cleanEmail = String(email).trim().toLowerCase();
  const rawPassword = String(password);

  // 2. Find admin in public.admin_users database
  const admin = await adminRepository.findByEmail(cleanEmail);
  if (!admin) {
    const error = new Error('Invalid login credentials.');
    error.statusCode = 401;
    throw error;
  }

  // 3. Confirm admin account is active
  if (!admin.isActive) {
    const error = new Error('Access denied. Administrator account is deactivated.');
    error.statusCode = 403;
    throw error;
  }

  // 4. Confirm administrator authorization role
  const hasRole = ALLOWED_ADMIN_ROLES.some(
    (role) => role.toUpperCase() === String(admin.role).toUpperCase()
  );

  if (!hasRole) {
    const error = new Error('Access denied. Administrator privileges required.');
    error.statusCode = 403;
    throw error;
  }

  // 5. Check password hash with bcrypt
  const isMatch = await bcrypt.compare(rawPassword, admin.password);
  if (!isMatch) {
    const error = new Error('Invalid login credentials.');
    error.statusCode = 401;
    throw error;
  }

  // 6. Generate 24-hour Admin JWT token
  const token = jwt.sign(
    {
      id: admin.id,
      email: admin.email,
      role: admin.role,
      isAdmin: true,
    },
    JWT_SECRET,
    { expiresIn: ADMIN_JWT_EXPIRES_IN }
  );

  console.log(`[ADMIN AUTH] Administrator logged in: ${admin.email} (Role: ${admin.role})`);

  // 7. Return exact frontend response structure (no name/title in user object)
  return {
    success: true,
    message: 'Admin authenticated successfully',
    token,
    user: {
      id: admin.id,
      email: admin.email,
      role: admin.role,
    },
  };
};

/**
 * Service: Fetch all buyers for Admin Portal
 * Reads all buyer profiles and seller profiles joined with users table.
 * Resolves user name from users table via user_id.
 * Formats strictly according to the frontend BuyersTab interface.
 * @returns {Promise<Array<object>>}
 */
export const getAllBuyersService = async () => {
  const autoBotService = await import('./autoBot.service.js').catch(() => null);
  const botEnabled = autoBotService
    ? await autoBotService.isAutoApprovalBotEnabled().catch(() => false)
    : false;
  const [
    {
      buyers,
      sellers,
      onboardedBuyerUsers = [],
      buyerAccessRows = [],
      buyerApps = [],
      uploadedDocs = [],
    },
    allPayments,
    allPlanRows,
  ] = await Promise.all([
    profileRepository.findAllBuyersWithUserDetails(),
    paymentRepository.findAllWithUsers().catch(() => []),
    planRepository.findAll().catch(() => []),
  ]);
  const buyerAnnualPlanRow = allPlanRows.find((r) => String(r.id || '').toUpperCase() === 'BUYER_ANNUAL');
  const buyerTopupPlanRow = allPlanRows.find((r) => String(r.id || '').toUpperCase() === 'BUYER_TOPUP_10');
  const adminBaseBuyerSlots = Math.max(1, Number(buyerAnnualPlanRow?.sellerSlots) || 10);
  const adminTopupBuyerSlots = Math.max(1, Number(buyerTopupPlanRow?.sellerSlots) || 10);
  const buyerCategoryRequestByUser = await categoryRequestRepository
    .findLatestByUserIds(buyers.map((b) => b.userId).filter(Boolean), 'BUYER')
    .catch(() => ({}));

  const latestBuyerAppByUser = new Map();
  for (const app of buyerApps) {
    if (!latestBuyerAppByUser.has(app.userId)) {
      latestBuyerAppByUser.set(app.userId, app);
    }
  }

  const buyerDocsByUser = new Map();
  for (const doc of uploadedDocs) {
    if (!buyerDocsByUser.has(doc.userId)) {
      buyerDocsByUser.set(doc.userId, []);
    }
    buyerDocsByUser.get(doc.userId).push(doc);
  }

  const accessByBuyer = {};
  for (const row of buyerAccessRows) {
    if (!row?.buyerId) continue;
    if (!accessByBuyer[row.buyerId]) accessByBuyer[row.buyerId] = [];
    accessByBuyer[row.buyerId].push(row);
  }

  const buyerPaymentsByUser = {};
  for (const p of allPayments) {
    if (!p?.userId || String(p.role || '').toUpperCase() !== 'BUYER') continue;
    if (!buyerPaymentsByUser[p.userId]) buyerPaymentsByUser[p.userId] = [];
    buyerPaymentsByUser[p.userId].push(p);
  }

  const buildBuyerQuotaAndHistory = (userId, bpProfile) => {
    const planStartedAt = bpProfile?.categoryDetails?.planStartedAt
      ? new Date(bpProfile.categoryDetails.planStartedAt)
      : null;
    const planStartedMs = planStartedAt && !Number.isNaN(planStartedAt.getTime()) ? planStartedAt.getTime() : null;

    const rawAccess = accessByBuyer[userId] || [];
    const cycleAccess = planStartedMs
      ? rawAccess.filter((r) => r.createdAt && new Date(r.createdAt).getTime() >= planStartedMs)
      : rawAccess;
    const usedSlots = cycleAccess.length;

    const rawPayments = buyerPaymentsByUser[userId] || [];
    const confirmedTopups = rawPayments.filter((p) => {
      const st = String(p.status || '').toUpperCase();
      const pid = String(p.planId || '').toUpperCase();
      if (pid !== 'BUYER_TOPUP_10' || (st !== 'CONFIRMED' && st !== 'SUCCESS')) return false;
      if (!planStartedMs) return true;
      const dt = p.paidAt || p.createdAt;
      return dt && new Date(dt).getTime() >= planStartedMs;
    });

    const slotTopupAudit = Array.isArray(bpProfile?.categoryDetails?.slotTopups)
      ? bpProfile.categoryDetails.slotTopups
      : [];
    const auditByPayId = new Map();
    for (const entry of slotTopupAudit) {
      if (entry?.paymentId && Number(entry?.addedSlots) >= 1) {
        auditByPayId.set(String(entry.paymentId), Math.round(Number(entry.addedSlots)));
      }
    }
    const totalTopupAdded = confirmedTopups.reduce((sum, p) => {
      const metaSlots = Number(p?.metadata?.addedSlots);
      const auditSlots = auditByPayId.get(String(p.id));
      if (Number.isFinite(metaSlots) && metaSlots >= 1) return sum + Math.round(metaSlots);
      if (Number.isFinite(auditSlots) && auditSlots >= 1) return sum + Math.round(auditSlots);
      return sum + adminTopupBuyerSlots;
    }, 0);
    const expectedMin = adminBaseBuyerSlots + totalTopupAdded;
    const sellerSlotsLimit = Math.max(Number(bpProfile?.sellerSlotsLimit || adminBaseBuyerSlots), expectedMin);

    const paymentHistory = rawPayments.map((p) => ({
      id: p.id,
      orderId: p.orderId,
      transactionId: p.transactionId || p.orderId || p.id,
      amount: Number(p.amount || (p.amountPaise ? Number(p.amountPaise) / 100 : 0)),
      plan: p.plan || 'Buyer Plan',
      planId: p.planId || '',
      paymentMethod: p.paymentMethod || 'RAZORPAY_ONLINE',
      status: p.status || 'CREATED',
      paidAt: p.paidAt || p.createdAt,
      createdAt: p.createdAt,
    }));

    return {
      usedSlots,
      sellerSlotsLimit,
      remainingSlots: Math.max(0, sellerSlotsLimit - usedSlots),
      sellersViewable: `${usedSlots} / ${sellerSlotsLimit}`,
      paymentHistory,
    };
  };

  const buyerUserIds = new Set();
  const formattedBuyers = [];

  // 1. Process actual buyer_profiles
  for (const bp of buyers) {
    buyerUserIds.add(bp.userId);
    const payInfo = resolveMemberPaymentDetails(allPayments, bp.userId, 'BUYER', bp.buyerPaid);
    const quota = buildBuyerQuotaAndHistory(bp.userId, bp);

    let commodities = bp.categoryDetails?.targetCommodities;
    if (!commodities && bp.categoryDetails) {
      if (Array.isArray(bp.categoryDetails.individualCommodities) && bp.categoryDetails.individualCommodities.length > 0) {
        commodities = bp.categoryDetails.individualCommodities.join(', ');
      } else if (bp.categoryDetails.mfgRawMaterials) {
        commodities = bp.categoryDetails.mfgRawMaterials;
      }
    }
    if (!commodities) {
      commodities = 'Paddy, Organic Vegetables, Millets, Oilseeds';
    }

    const operatingDistrict = bp.district
      ? `${bp.district}${bp.state ? `, ${bp.state}` : ', Tamil Nadu'}`
      : 'Tamil Nadu';

    const registeredDate = bp.createdAt
      ? new Date(bp.createdAt).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : 'Active';

    const buyerCatReq = buyerCategoryRequestByUser[bp.userId] || null;
    const app = latestBuyerAppByUser.get(bp.userId);
    const bpCompliance = extractSellerComplianceFromDetails(bp.categoryDetails);
    const isTwoStepOtherBuyer =
      Boolean(buyerCatReq) ||
      Boolean(bp.categoryDetails?.resolvedCategoryMapping) ||
      bp.categoryDetails?.adminStatus === 'Details Required' ||
      String(bp.buyerType || '').trim().toUpperCase() === 'OTHER';

    const rawAdminStatus = bp.categoryDetails?.adminStatus;
    let resolvedBuyerStatus = rawAdminStatus
      ? rawAdminStatus
      : app?.overallStatus && APP_STATUS_TO_UI[app.overallStatus.toUpperCase()]
        ? APP_STATUS_TO_UI[app.overallStatus.toUpperCase()]
        : payInfo.isPaid
          ? 'Approved'
          : 'Pending Review';

    if (
      botEnabled &&
      autoBotService &&
      !isTwoStepOtherBuyer &&
      (resolvedBuyerStatus === 'Pending Review' || resolvedBuyerStatus === 'Payment Pending')
    ) {
      await autoBotService.evaluateAndProcessApplication(bp.userId, 'BUYER').catch(() => null);
      resolvedBuyerStatus = 'Approved';
    }

    const certifications = buildSellerCertifications({
      userId: bp.userId,
      profileId: bp.id,
      appDocuments: app?.documents,
      userDocs: buyerDocsByUser.get(bp.userId) || [],
      gstin: bpCompliance.gstin,
      fssaiNumber: bpCompliance.fssaiNumber,
      isOnboarded: bp.buyerOnboarded,
    });
    const submittedUserData = flattenSubmittedUserData(bp.categoryDetails, app?.profilePayload || {});

    formattedBuyers.push({
      id: bp.id,
      userId: bp.userId,
      // Real user name strictly retrieved from users table (joined via bp.user_id = users.id)
      name: bp.userName || bp.businessName || 'Agri Mandi Buyer',
      businessName: bp.businessName || '',
      contactName: bp.userName || 'Procurement Desk',
      username: bp.userName || '',
      phone: bp.userMobile || '',
      email: bp.userEmail || '',
      emailVerified: Boolean(bp.userIsVerified),
      pinCode: bp.pinCode || '',
      district: bp.district || 'Coimbatore',
      operatingDistrict,
      buyerType: bp.buyerType || 'Business / Mandi Trader',
      sellersViewable: quota.sellersViewable,
      usedSlots: quota.usedSlots,
      sellerSlotsLimit: quota.sellerSlotsLimit,
      remainingSlots: quota.remainingSlots,
      paymentHistory: quota.paymentHistory,
      subscriptionStatus: payInfo.subscriptionLabel,
      buyerPaid: payInfo.isPaid,
      isPaid: payInfo.isPaid,
      payment: payInfo.payment,
      amount: payInfo.amount,
      transactionId: payInfo.transactionId,
      invoiceNumber: payInfo.invoiceNumber,
      paymentMethod: payInfo.paymentMethod,
      paidAt: payInfo.paidAt,
      status: resolvedBuyerStatus,
      adminStatus: resolvedBuyerStatus,
      categoryRequest: buyerCatReq,
      resolvedCategoryMapping: bp.categoryDetails?.resolvedCategoryMapping || null,
      otherCategoryRequest: bp.categoryDetails?.otherCategoryRequest || null,
      registeredDate,
      applicationSubmittedAt: app?.submittedAt || bp.userCreatedAt || bp.createdAt || null,
      interestCommodities: commodities,
      procurementVolume: bp.categoryDetails?.procurementVolume || bp.categoryDetails?.individualVolume || 'Regular',
      isGst: bpCompliance.isGst,
      gstin: bpCompliance.gstin,
      fssaiNumber: bpCompliance.fssaiNumber,
      aadhaarNumber: bp.aadhaarNumber || '',
      state: bp.state || '',
      address: bp.address || '',
      certifications,
      submittedUserData,
      applicationId: app?.id || null,
      adminComments: app?.adminComments || '',
      rawCategoryDetails: bp.categoryDetails || {},
      rawProfilePayload: app?.profilePayload || {},
      sourceTable: 'buyer_profiles',
    });
  }

  // 2. Also check seller_profiles for any users with buyer_onboarded or profiles as requested by user
  for (const sp of sellers) {
    if (!buyerUserIds.has(sp.userId) && sp.buyerOnboarded) {
      buyerUserIds.add(sp.userId);
      const payInfo = resolveMemberPaymentDetails(allPayments, sp.userId, 'BUYER', true);
      const quota = buildBuyerQuotaAndHistory(sp.userId, null);

      const registeredDate = sp.createdAt
        ? new Date(sp.createdAt).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })
        : 'Active';

      const spCompliance = extractSellerComplianceFromDetails(sp.categoryDetails);

    formattedBuyers.push({
        id: `BP_${sp.id.replace('SP_', '')}`,
        userId: sp.userId,
        // Real user name strictly retrieved from users table (joined via sp.user_id = users.id)
        name: sp.userName || sp.businessName || 'Wholesale Buyer',
        businessName: sp.businessName || '',
        contactName: sp.userName || 'Procurement Desk',
        phone: sp.userMobile || '',
        email: sp.userEmail || '',
        district: sp.district || 'Coimbatore',
        operatingDistrict: `${sp.district || 'Coimbatore'}, Tamil Nadu`,
        buyerType: 'Business / Mandi Trader',
        sellersViewable: quota.sellersViewable,
        usedSlots: quota.usedSlots,
        sellerSlotsLimit: quota.sellerSlotsLimit,
        remainingSlots: quota.remainingSlots,
        paymentHistory: quota.paymentHistory,
        subscriptionStatus: payInfo.subscriptionLabel,
        buyerPaid: payInfo.isPaid,
        isPaid: payInfo.isPaid,
        payment: payInfo.payment,
        status: 'Active',
        registeredDate,
        interestCommodities: sp.primaryProducts || 'Paddy, Organic Vegetables, Millets',
        procurementVolume: sp.capacity || 'Regular',
        isGst: spCompliance.isGst,
        gstin: spCompliance.gstin,
        fssaiNumber: spCompliance.fssaiNumber,
        aadhaarNumber: sp.aadhaarNumber || '',
        state: sp.state || '',
        address: sp.farmAddress || '',
        sourceTable: 'seller_profiles',
      });
    }
  }

  // 3. Ensure any user with buyer_onboarded = true or buyer_paid = true without a profile row still shows up
  for (const u of onboardedBuyerUsers) {
    if (!buyerUserIds.has(u.id)) {
      buyerUserIds.add(u.id);
      const payInfo = resolveMemberPaymentDetails(allPayments, u.id, 'BUYER', u.buyerPaid);

      const registeredDate = u.createdAt
        ? new Date(u.createdAt).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })
        : 'Active';

    formattedBuyers.push({
        id: `USR_${u.id.replace('usr_', '').slice(0, 8).toUpperCase()}`,
        userId: u.id,
        name: u.name || 'Registered Buyer',
        businessName: '',
        contactName: u.name || 'Registered Buyer',
        phone: u.mobile || '',
        email: u.email || '',
        district: 'Tamil Nadu',
        operatingDistrict: 'Tamil Nadu',
        buyerType: 'Verified Buyer',
        sellersViewable: '0 / 10',
        subscriptionStatus: payInfo.subscriptionLabel,
        buyerPaid: payInfo.isPaid,
        isPaid: payInfo.isPaid,
        payment: payInfo.payment,
        amount: payInfo.amount,
        transactionId: payInfo.transactionId,
        invoiceNumber: payInfo.invoiceNumber,
        paymentMethod: payInfo.paymentMethod,
        paidAt: payInfo.paidAt,
        status: payInfo.isPaid ? 'Active' : botEnabled ? 'Approved' : 'Payment Pending',
        registeredDate,
        interestCommodities: 'Fresh Vegetables, Fruits, Millets, Paddy',
        procurementVolume: 'Regular',
        isGst: false,
        gstin: '',
        fssaiNumber: '',
        address: '',
        sourceTable: 'users',
      });
    }
  }

  return signObjectUrlsDeep(formattedBuyers, 'user_documents', 3600);
};

/**
 * Service: Update buyer profile
 * @param {string} id
 * @param {object} updateData
 * @returns {Promise<object>}
 */
export const updateBuyerService = async (id, updateData) => {
  const cleanId = String(id || '').replace(/[<>]/g, '').trim();
  const updated = await profileRepository.updateBuyerById(cleanId, updateData);
  return updated;
};

const SELLER_CATEGORY_LABELS = {
  'CAT-SEL-01': 'Farmer & Cultivators',
  'CAT-SEL-02': 'Agricultural Producer (FPO)',
  'CAT-SEL-03': 'Organic Producer',
  'CAT-SEL-04': 'Raw-Material Provider',
  'CAT-SEL-05': 'Ingredient Producer',
  'CAT-SEL-06': 'Manufacturer',
  'CAT-SEL-07': 'Value-Added Manufacturer',
  'CAT-SEL-08': 'Other Agri Enterprises',
};

const APP_STATUS_TO_UI = {
  APPROVED: 'Approved',
  DETAILS_REQUIRED: 'Details Required',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
  PENDING_REVIEW: 'Pending Review',
  PAYMENT_PENDING: 'Payment Pending',
};

/**
 * Extract human-readable products offered from seller categoryDetails JSONB
 */
const extractSellerProducts = (details = {}) => {
  if (details.productsOffered) return String(details.productsOffered);

  const listKeys = ['crops', 'fpoCrops', 'organicCrops', 'rawCommodities'];
  for (const key of listKeys) {
    if (Array.isArray(details[key]) && details[key].length > 0) {
      return details[key].join(', ');
    }
  }

  const textKeys = ['ingProducts', 'mfgProductsOffered', 'vamProducts', 'otherProducts'];
  for (const key of textKeys) {
    if (details[key]) return String(details[key]);
  }

  return 'Direct Agricultural Harvest';
};

const HIDDEN_SUBMITTED_KEYS = new Set([
  'id',
  'userId',
  'createdAt',
  'updatedAt',
  'status',
  'adminStatus',
  'sellerType',
  'sellerTypes',
  'unlockedCategories',
  'selectedSellerTypes',
  'selectedCategories',
  'categoryIds',
  'categoryId',
  'categoryName',
  'categoryDetails',
  'connectedCategories',
  'documents',
  'onboardingDetails',
  'isGst',
  'sellerOnboarded',
  'sellerPaid',
  'buyerOnboarded',
  'buyerPaid',
  'onboardingStatus',
  // Structured fields already displayed in dedicated Registration / Profile / Location sections
  'businessName',
  'otherSellerName',
  'state',
  'aadhaarNumber',
  'aadhaar_number',
  'district',
  'village',
  'pinCode',
  'pincode',
  'farmAddress',
  'address',
  // Legacy createInitialSellerData boilerplate defaults unrelated to dynamic admin-configured categories
  'fpoStructure',
  'fpoIsRegistered',
  'organicCertStatus',
  'organicHasLicense',
  'ingHasFssai',
  'mfgHasFssai',
  'mfgIsGst',
  'vaHasFssai',
  'otherIsGst',
  'otherCategoryRequest',
  'otherCategoryName',
  'otherCategoryDescription',
]);

const formatFieldLabel = (key = '') =>
  String(key)
    .replace(/_/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const flattenSubmittedUserData = (categoryDetails = {}, profilePayload = {}) => {
  const entries = [];
  const seen = new Set();

  const pushEntry = (label, value, section = 'Category Compliance') => {
    if (value === null || value === undefined || value === '') return;
    if (Array.isArray(value)) {
      const joined = value
        .filter((x) => x !== null && x !== undefined && typeof x !== 'object' && String(x).trim() !== '')
        .join(', ');
      if (!joined) return;
      value = joined;
    } else if (typeof value === 'object') {
      return;
    }
    const cleanVal = String(value).trim();
    if (!cleanVal || cleanVal === '[object Object]') return;
    const dedupeKey = label.toLowerCase();
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    entries.push({ label, value: cleanVal, section });
  };

  const ingestObject = (obj = {}, section = 'Category Compliance') => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
    for (const [k, v] of Object.entries(obj)) {
      if (HIDDEN_SUBMITTED_KEYS.has(k)) continue;
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        const subCategoryName = v.categoryName || formatFieldLabel(k);
        for (const [subK, subV] of Object.entries(v)) {
          if (HIDDEN_SUBMITTED_KEYS.has(subK)) continue;
          pushEntry(formatFieldLabel(subK), subV, subCategoryName);
        }
      } else {
        pushEntry(formatFieldLabel(k), v, section);
      }
    }
  };

  // Prefer dynamic onboardingDetails answered by the user for their selected category
  if (profilePayload?.onboardingDetails && typeof profilePayload.onboardingDetails === 'object') {
    ingestObject(profilePayload.onboardingDetails, 'Onboarding Answers');
  }
  ingestObject(categoryDetails, 'Category Compliance');
  ingestObject(profilePayload, 'Onboarding Answers');

  return entries;
};

const buildSellerInsightsSummary = ({
  uiStatus,
  submittedEntries = [],
  certifications = [],
  sellerTypes = [],
  payInfo,
  isGst,
  fssaiNumber,
}) => {
  const realDocsCount = certifications.filter((c) => c.url || c.previewUrl).length;
  const totalInsights = Math.max(
    1,
    submittedEntries.length + realDocsCount + sellerTypes.length + (isGst ? 1 : 0) + (fssaiNumber ? 1 : 0)
  );

  if (uiStatus === 'Approved') {
    return {
      count: totalInsights,
      countLabel: `${totalInsights} INSIGHTS`,
      statusCue: payInfo?.isPaid ? 'ACTIVE · VERIFIED & PAID' : 'APPROVED · PAYMENT REQUESTED',
      progress: 100,
      tone: 'approved',
      requiresDecision: false,
    };
  }

  if (uiStatus === 'Rejected' || uiStatus === 'Suspended') {
    return {
      count: totalInsights,
      countLabel: `${totalInsights} INSIGHTS`,
      statusCue: uiStatus === 'Suspended' ? 'ACCOUNT SUSPENDED' : 'APPLICATION DECLINED',
      progress: 100,
      tone: 'rejected',
      requiresDecision: false,
    };
  }

  if (uiStatus === 'Pending Review') {
    return {
      count: totalInsights,
      countLabel: `${totalInsights} INSIGHTS · ADMIN DECISION REQUIRED`,
      statusCue: realDocsCount > 0 ? `${realDocsCount} docs & ${submittedEntries.length} fields ready` : 'Profile queued for review',
      progress: Math.min(92, Math.max(55, 40 + realDocsCount * 15 + Math.min(submittedEntries.length, 6) * 5)),
      tone: 'review',
      requiresDecision: true,
    };
  }

  const cueText = realDocsCount > 0 ? 'Verifying uploaded certificates...' : 'Awaiting document & form completion...';
  return {
    count: totalInsights,
    countLabel: cueText,
    statusCue: cueText,
    progress: Math.min(50, Math.max(20, 15 + submittedEntries.length * 4 + realDocsCount * 10)),
    tone: 'pending',
    requiresDecision: false,
  };
};

const buildSellerCertifications = ({
  userId,
  profileId,
  appDocuments,
  userDocs = [],
  gstin,
  fssaiNumber,
  organicScopeNumber,
  organicCertStatus,
  organicCertAgency,
  isOnboarded = false,
}) => {
  const certifications = [];
  const seenDocIds = new Set();

  // 1. Real rows from 'documents' table strictly scoped to this userId
  for (const d of userDocs) {
    if (d.id) seenDocIds.add(d.id);
    const previewUrl = `/api/v1/documents/${encodeURIComponent(d.id)}/view?userId=${encodeURIComponent(userId)}`;
    certifications.push({
      id: d.id,
      documentId: d.id,
      userId,
      name: d.documentType || 'Uploaded Document',
      number: d.id || d.fileName,
      fileName: d.fileName,
      mimeType: d.mimeType || '',
      storagePath: d.storagePath || '',
      authority: 'Verified Upload',
      validity: d.status || 'Uploaded',
      url: d.fileUrl || null,
      previewUrl,
    });
  }

  // 2. Supplement any valid non-blob document entries from application snapshot
  if (appDocuments && typeof appDocuments === 'object') {
    for (const [docKey, docVal] of Object.entries(appDocuments)) {
      if (!docVal || typeof docVal !== 'object') continue;
      const docId = docVal.documentId || '';
      if (docId && seenDocIds.has(docId)) continue;
      const rawUrl = typeof docVal.url === 'string' && !docVal.url.startsWith('blob:') ? docVal.url : null;
      if (!rawUrl && !docId) continue;
      if (docId) seenDocIds.add(docId);

      certifications.push({
        id: docId || docKey,
        documentId: docId || null,
        userId,
        name: docVal.documentType || docKey.replace(/_/g, ' '),
        number: docId || docVal.fileName || 'Uploaded',
        fileName: docVal.fileName || docKey,
        mimeType: docVal.mimeType || '',
        authority: 'Verified Upload',
        validity: 'Submitted',
        url: rawUrl,
        previewUrl: docId?.startsWith('DOC_')
          ? `/api/v1/documents/${encodeURIComponent(docId)}/view?userId=${encodeURIComponent(userId)}`
          : rawUrl,
      });
    }
  }

  if (gstin) {
    certifications.push({
      name: 'GSTIN Registration',
      number: gstin,
      authority: 'GST Council India',
      validity: 'Active',
    });
  }
  if (fssaiNumber) {
    certifications.push({
      name: 'FSSAI Food License',
      number: fssaiNumber,
      authority: 'FSSAI India',
      validity: 'Active',
    });
  }
  if (organicScopeNumber) {
    certifications.push({
      name: organicCertStatus || 'Organic Certification',
      number: organicScopeNumber,
      authority: organicCertAgency || 'NPOP / PGS-India',
      validity: 'Active',
    });
  }
  if (certifications.length === 0) {
    certifications.push({
      name: 'Cultivator Onboarding Record',
      number: profileId || userId,
      authority: 'Ulavan Santhai Verification',
      validity: isOnboarded ? 'Onboarded' : 'Pending',
    });
  }

  return certifications;
};

/**
 * Service: Fetch all sellers for Admin Portal
 * Reads all records from seller_profiles joined with users table (name, email, mobile via user_id)
 * and latest seller application status/documents.
 * Formats strictly according to frontend SellersTab interface.
 * @returns {Promise<Array<object>>}
 */
export const getAllSellersService = async () => {
  const autoBotService = await import('./autoBot.service.js').catch(() => null);
  const botEnabled = autoBotService
    ? await autoBotService.isAutoApprovalBotEnabled().catch(() => false)
    : false;
  const [
    {
      sellers,
      sellerApps,
      onboardedSellerUsers = [],
      uploadedDocs = [],
    },
    allCategories,
    allPayments,
  ] = await Promise.all([
    profileRepository.findAllSellersWithUserDetails(),
    categoryRepository.findAllWithPlans().catch(() => []),
    paymentRepository.findAllWithUsers().catch(() => []),
  ]);

  const allLookupUserIds = [
    ...sellers.map((s) => s.userId),
    ...onboardedSellerUsers.map((u) => u.id),
  ];
  const [categoryRequestByUser, unlockRequestsByUser] = await Promise.all([
    categoryRequestRepository.findLatestByUserIds(allLookupUserIds, 'SELLER').catch(() => ({})),
    categoryRequestRepository.findUnlockRequestsByUserIds(allLookupUserIds).catch(() => ({})),
  ]);

  // Map latest seller application per userId
  const latestAppByUser = new Map();
  for (const app of sellerApps) {
    if (!latestAppByUser.has(app.userId)) {
      latestAppByUser.set(app.userId, app);
    }
  }

  // Group uploaded documents per userId and sellerProfileId
  const docsByUser = new Map();
  const docsByProfileId = new Map();
  for (const doc of uploadedDocs) {
    if (!docsByUser.has(doc.userId)) {
      docsByUser.set(doc.userId, []);
    }
    docsByUser.get(doc.userId).push(doc);
    if (doc.sellerProfileId) {
      if (!docsByProfileId.has(doc.sellerProfileId)) {
        docsByProfileId.set(doc.sellerProfileId, []);
      }
      docsByProfileId.get(doc.sellerProfileId).push(doc);
    }
  }

  const sellerUserIds = new Set();

  const categoryNameMap = new Map();
  for (const cat of allCategories) {
    categoryNameMap.set(cat.id, cat.name);
  }

  if (botEnabled && autoBotService) {
    for (const sp of sellers) {
      const details = sp.categoryDetails || {};
      const isTwoStepOther =
        Boolean(categoryRequestByUser[sp.userId]) ||
        Boolean(details.resolvedCategoryMapping) ||
        details.adminStatus === 'Details Required' ||
        (Array.isArray(sp.sellerType) &&
          sp.sellerType.some((t) => String(t).trim().toUpperCase() === 'OTHER'));
      if (isTwoStepOther) continue;

      const app = latestAppByUser.get(sp.userId);
      const payInfo = resolveMemberPaymentDetails(allPayments, sp.userId, 'SELLER', sp.sellerPaid);
      const currStatus =
        details.adminStatus ||
        (app?.overallStatus && APP_STATUS_TO_UI[app.overallStatus.toUpperCase()]) ||
        (sp.sellerOnboarded || payInfo.isPaid ? 'Pending Review' : 'Payment Pending');
      if (currStatus === 'Pending Review' || currStatus === 'Payment Pending') {
        await autoBotService.evaluateAndProcessApplication(sp.userId, 'SELLER').catch(() => null);
      }
    }
  }

  const formattedSellers = sellers.map((sp) => {
    sellerUserIds.add(sp.userId);
    const details = sp.categoryDetails || {};
    const spCompliance = extractSellerComplianceFromDetails(details);
    const app = latestAppByUser.get(sp.userId);
    const payInfo = resolveMemberPaymentDetails(allPayments, sp.userId, 'SELLER', sp.sellerPaid);
    const paymentAttempts = allPayments
      .filter((p) => p.userId === sp.userId && String(p.role || '').toUpperCase() === 'SELLER')
      .map((p) => ({
        id: p.id,
        orderId: p.orderId || null,
        transactionId: p.transactionId || null,
        amount: Math.round(Number(p.amount || 0)),
        status: p.status,
        method: p.paymentMethod || 'Razorpay',
        plan: p.plan || 'Seller Membership',
        failureReason: p.metadata?.lastFailureReason || null,
        paidAt: p.paidAt || p.createdAt || null,
        createdAt: p.createdAt || null,
      }));

    const categoryRequest = categoryRequestByUser[sp.userId] || null;
    const sellerTypes = Array.isArray(sp.sellerType)
      ? sp.sellerType.map((code) => {
          if (String(code).trim().toUpperCase() === 'OTHER') {
            return categoryRequest?.requestedName
              ? `Other (${categoryRequest.requestedName})`
              : 'Other (Custom Request)';
          }
          return categoryNameMap.get(code) || SELLER_CATEGORY_LABELS[code] || code;
        })
      : sp.sellerType
        ? [
            String(sp.sellerType).trim().toUpperCase() === 'OTHER'
              ? categoryRequest?.requestedName
                ? `Other (${categoryRequest.requestedName})`
                : 'Other (Custom Request)'
              : categoryNameMap.get(sp.sellerType) || SELLER_CATEGORY_LABELS[sp.sellerType] || sp.sellerType,
          ]
        : ['Agricultural Products'];

    const isTwoStepOther =
      Boolean(categoryRequest) ||
      Boolean(details.resolvedCategoryMapping) ||
      details.adminStatus === 'Details Required' ||
      (Array.isArray(sp.sellerType) &&
        sp.sellerType.some((t) => String(t).trim().toUpperCase() === 'OTHER'));

    let uiStatus =
      details.adminStatus ||
      (app?.overallStatus && APP_STATUS_TO_UI[app.overallStatus.toUpperCase()]) ||
      (sp.sellerOnboarded || payInfo.isPaid ? 'Pending Review' : 'Payment Pending');
    if (botEnabled && !isTwoStepOther && (uiStatus === 'Pending Review' || uiStatus === 'Payment Pending')) {
      uiStatus = 'Approved';
    }

    const sellerSubscriptionLabel = payInfo.isPaid
      ? payInfo.subscriptionLabel
      : uiStatus === 'Approved'
        ? 'Payment Requested'
        : uiStatus === 'Rejected' || uiStatus === 'Suspended'
          ? 'Inactive (Not Billed)'
          : 'Pre-Approval (Unpaid)';

    const address =
      sp.farmAddress ||
      [sp.district, sp.pinCode].filter(Boolean).join(', ') ||
      'Tamil Nadu';

    const mergedProfileDocsMap = new Map();
    for (const d of [...(docsByProfileId.get(sp.id) || []), ...(docsByUser.get(sp.userId) || [])]) {
      if (d?.id && !mergedProfileDocsMap.has(d.id)) mergedProfileDocsMap.set(d.id, d);
    }

    const certifications = buildSellerCertifications({
      userId: sp.userId,
      profileId: sp.id,
      appDocuments: app?.documents,
      userDocs: Array.from(mergedProfileDocsMap.values()),
      gstin: spCompliance.gstin,
      fssaiNumber: spCompliance.fssaiNumber,
      organicScopeNumber: details.organicScopeNumber,
      organicCertStatus: details.organicCertStatus,
      organicCertAgency: details.organicCertAgency,
      isOnboarded: sp.sellerOnboarded,
    });

    const registeredDate = sp.createdAt
      ? new Date(sp.createdAt).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : 'Active';

    const submittedUserData = flattenSubmittedUserData(details, app?.profilePayload || {});
    const insights = buildSellerInsightsSummary({
      uiStatus,
      submittedEntries: submittedUserData,
      certifications,
      sellerTypes,
      payInfo,
      isGst: spCompliance.isGst,
      fssaiNumber: spCompliance.fssaiNumber,
    });

    return {
      id: sp.id,
      userId: sp.userId,
      businessName: sp.businessName || sp.userName || 'Direct Farm Producer',
      sellerType: sellerTypes.join(', '),
      contactName: sp.userName || 'Primary Cultivator',
      username: sp.userName || '',
      phone: sp.userMobile || '',
      email: sp.userEmail || '',
      emailVerified: Boolean(sp.userIsVerified),
      accountCreatedAt: sp.userCreatedAt || sp.createdAt || null,
      state: sp.state || '',
      district: sp.district || '',
      village: '',
      pinCode: sp.pinCode || '',
      streetAddress: sp.farmAddress || '',
      aadhaarNumber: sp.aadhaarNumber || '',
      subscription: sellerSubscriptionLabel,
      sellerPaid: payInfo.isPaid,
      isPaid: payInfo.isPaid,
      payment: payInfo.payment,
      paymentAttempts,
      amount: payInfo.amount,
      transactionId: payInfo.transactionId,
      invoiceNumber: payInfo.invoiceNumber,
      paymentMethod: payInfo.paymentMethod,
      paidAt: payInfo.paidAt,
      status: uiStatus,
      address,
      productsOffered: extractSellerProducts(details),
      certifications,
      registeredDate,
      isGst: spCompliance.isGst,
      gstin: spCompliance.gstin,
      fssaiNumber: spCompliance.fssaiNumber,
      applicationId: app?.id || null,
      applicationSubmittedAt: app?.submittedAt || null,
      adminComments: app?.adminComments || '',
      submittedUserData,
      rawCategoryDetails: details,
      rawProfilePayload: app?.profilePayload || {},
      categoryRequest,
      categoryUnlockRequests: unlockRequestsByUser[sp.userId] || [],
      insights,
    };
  });

  // Include any user with seller_onboarded = true or seller_paid = true without a profile row
  for (const u of onboardedSellerUsers) {
    if (!sellerUserIds.has(u.id)) {
      sellerUserIds.add(u.id);
      const userDocs = docsByUser.get(u.id) || [];
      const app = latestAppByUser.get(u.id);
      const payInfo = resolveMemberPaymentDetails(allPayments, u.id, 'SELLER', u.sellerPaid);
      const certifications = buildSellerCertifications({
        userId: u.id,
        profileId: u.id,
        appDocuments: app?.documents,
        userDocs,
        isOnboarded: true,
      });

      const registeredDate = u.createdAt
        ? new Date(u.createdAt).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })
        : 'Active';

      const fallbackStatus =
        (app?.overallStatus && APP_STATUS_TO_UI[app.overallStatus.toUpperCase()]) ||
        (u.sellerOnboarded || payInfo.isPaid ? 'Pending Review' : 'Payment Pending');
      const fallbackEntries = flattenSubmittedUserData({}, app?.profilePayload || {});
      const fallbackInsights = buildSellerInsightsSummary({
        uiStatus: fallbackStatus,
        submittedEntries: fallbackEntries,
        certifications,
        sellerTypes: [app?.subType || 'Farmer & Cultivators'],
        payInfo,
        isGst: false,
        fssaiNumber: '',
      });

      formattedSellers.push({
        id: `USR_${u.id.replace('usr_', '').slice(0, 8).toUpperCase()}`,
        userId: u.id,
        businessName: u.name || 'Registered Cultivator',
        sellerType: app?.subType || 'Farmer & Cultivators',
        contactName: u.name || 'Primary Cultivator',
        username: u.name || '',
        phone: u.mobile || '',
        email: u.email || '',
        emailVerified: Boolean(u.isVerified),
        accountCreatedAt: u.createdAt || null,
        state: '',
        district: 'Tamil Nadu',
        village: '',
        pinCode: '',
        aadhaarNumber: '',
        subscription: payInfo.isPaid
          ? payInfo.subscriptionLabel
          : fallbackStatus === 'Approved'
            ? 'Payment Requested'
            : 'Pre-Approval (Unpaid)',
        sellerPaid: payInfo.isPaid,
        isPaid: payInfo.isPaid,
        payment: payInfo.payment,
        paymentAttempts: allPayments
          .filter((p) => p.userId === u.id && String(p.role || '').toUpperCase() === 'SELLER')
          .map((p) => ({
            id: p.id,
            orderId: p.orderId || null,
            transactionId: p.transactionId || null,
            amount: Math.round(Number(p.amount || 0)),
            status: p.status,
            method: p.paymentMethod || 'Razorpay',
            plan: p.plan || 'Seller Membership',
            paidAt: p.paidAt || p.createdAt || null,
            createdAt: p.createdAt || null,
          })),
        amount: payInfo.amount,
        transactionId: payInfo.transactionId,
        invoiceNumber: payInfo.invoiceNumber,
        paymentMethod: payInfo.paymentMethod,
        paidAt: payInfo.paidAt,
        status: fallbackStatus,
        address: 'Tamil Nadu',
        productsOffered: 'Direct Agricultural Harvest',
        certifications,
        registeredDate,
        isGst: false,
        gstin: '',
        fssaiNumber: '',
        applicationId: app?.id || null,
        applicationSubmittedAt: app?.submittedAt || null,
        adminComments: app?.adminComments || '',
        submittedUserData: fallbackEntries,
        rawCategoryDetails: {},
        rawProfilePayload: app?.profilePayload || {},
        categoryRequest: categoryRequestByUser[u.id] || null,
        categoryUnlockRequests: unlockRequestsByUser[u.id] || [],
        insights: fallbackInsights,
      });
    }
  }

  return signObjectUrlsDeep(formattedSellers, 'user_documents', 3600);
};

/**
 * Service: Fetch all payment transactions joined with user details for Admin Portal
 * @returns {Promise<Array<object>>}
 */
export const getAllPaymentsService = async () => {
  const rows = await paymentRepository.findAllWithUsers();
  return rows.map((p) => {
    const rawStatus = String(p.status || '').toUpperCase();
    const uiStatus =
      rawStatus === 'CONFIRMED' || rawStatus === 'SUCCESS'
        ? 'Success'
        : rawStatus === 'FAILED'
          ? 'Failed'
          : 'Pending';
    const amountNum = Math.round(Number(p.amount || 0));
    const dateObj = p.paidAt || p.createdAt;
    const formattedDate = dateObj
      ? new Date(dateObj).toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '—';

    return {
      id: p.transactionId || p.orderId || p.id,
      paymentId: p.id,
      orderId: p.orderId || null,
      userId: p.userId,
      user: p.userName || p.userEmail || 'Member',
      email: p.userEmail || '',
      type: p.role === 'BUYER' ? 'Buyer Membership' : 'Seller Membership',
      role: p.role,
      plan: p.plan || p.planId || 'Platform Membership',
      amount: `₹${amountNum}`,
      amountValue: amountNum,
      method: p.paymentMethod || 'Razorpay',
      date: formattedDate,
      paidAt: p.paidAt || p.createdAt,
      invoiceNumber: buildInvoiceNumber(p),
      status: uiStatus,
    };
  });
};

/**
 * Service: Update seller profile / administrative status
 * @param {string} id
 * @param {object} updateData
 * @returns {Promise<object>}
 */
export const updateSellerService = async (id, updateData) => {
  const cleanId = String(id || '').replace(/[<>]/g, '').trim();
  const updated = await profileRepository.updateSellerById(cleanId, updateData);
  return updated;
};

/**
 * Helper: Replace 'OTHER' token in seller's application subType & profilePayload.selectedCategories
 * cleanly after Admin maps or approves a new category.
 */
const syncSellerApplicationCategoryResolution = async (userId, resolvedCategory) => {
  const latestApp = await applicationRepository.findLatestByUserIdAndRole(userId, 'SELLER');
  if (!latestApp) return null;

  const currentParts = String(latestApp.subType || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const replacedParts = [];
  for (const part of currentParts) {
    const low = part.toLowerCase();
    if (low === 'other' || low === 'other classification' || low === 'custom') {
      if (resolvedCategory?.name && !replacedParts.includes(resolvedCategory.name)) {
        replacedParts.push(resolvedCategory.name);
      }
    } else if (!replacedParts.includes(part)) {
      replacedParts.push(part);
    }
  }
  if (resolvedCategory?.name && replacedParts.length === 0) {
    replacedParts.push(resolvedCategory.name);
  }

  const nextPayload = {
    ...(latestApp.profilePayload && typeof latestApp.profilePayload === 'object'
      ? latestApp.profilePayload
      : {}),
  };

  if (Array.isArray(nextPayload.selectedCategories)) {
    const nextSel = nextPayload.selectedCategories.map((c) => {
      const low = String(c || '').trim().toLowerCase();
      return low === 'other' || low === 'other classification' || low === 'custom'
        ? resolvedCategory.name
        : c;
    });
    nextPayload.selectedCategories = Array.from(new Set(nextSel.filter(Boolean)));
  }
  if (Array.isArray(nextPayload.selectedSellerTypes)) {
    const nextSelTypes = nextPayload.selectedSellerTypes.map((c) => {
      const low = String(c || '').trim().toLowerCase();
      return low === 'other' || low === 'other classification' || low === 'custom'
        ? resolvedCategory.name
        : c;
    });
    nextPayload.selectedSellerTypes = Array.from(new Set(nextSelTypes.filter(Boolean)));
  }

  await applicationRepository.upsert(latestApp.id, {
    userId,
    role: 'SELLER',
    subType: replacedParts.join(', ').slice(0, 255) || resolvedCategory?.name || latestApp.subType,
    profilePayload: nextPayload,
  });

  return latestApp;
};

/**
 * Service: Resolve an "Other" Seller Classification Request from Admin Panel
 * Supports 3 explicit actions:
 *  - MAP_EXISTING: Map "Other" to an active category (optionally appending a subcategory), approve seller.
 *  - CREATE_NEW: Approve & insert a new row in `product_categories`, swap "Other" -> new category, approve seller.
 *  - REJECT: Reject the custom classification & decline the seller application (keeps product_categories clean).
 */
export const resolveSellerCategoryRequestService = async (sellerId, payload = {}, adminUser = null) => {
  const cleanId = String(sellerId || '').replace(/[<>]/g, '').trim();
  const action = String(payload.action || '').trim().toUpperCase();

  if (!['MAP_EXISTING', 'CREATE_NEW', 'REJECT'].includes(action)) {
    const err = new Error('Invalid action. Expected MAP_EXISTING, CREATE_NEW, or REJECT.');
    err.statusCode = 400;
    throw err;
  }

  const existingSeller =
    (await profileRepository.findSellerById(cleanId)) ||
    (await profileRepository.findSellerByUserId(cleanId));

  if (!existingSeller) {
    const err = new Error('Seller profile not found.');
    err.statusCode = 404;
    throw err;
  }

  const userId = existingSeller.userId;
  let catRequest = payload.requestId
    ? await categoryRequestRepository.findById(payload.requestId)
    : await categoryRequestRepository.findLatestSellerByUserId(userId);

  const requestedNameFallback =
    catRequest?.requestedName ||
    existingSeller.categoryDetails?.otherCategoryRequest?.requestedName ||
    payload.categoryName ||
    'Custom Classification';

  // Ensure a category_requests audit row exists even for legacy "Other" profiles
  if (!catRequest) {
    catRequest = await categoryRequestRepository.upsertPendingRequest({
      userId,
      sellerProfileId: existingSeller.id,
      requestedName: requestedNameFallback,
      description: existingSeller.categoryDetails?.otherCategoryRequest?.description || '',
    });
  }

  const adminActor = adminUser?.email || adminUser?.id || 'admin';
  const isCategoryUnlockFlow =
    String(catRequest?.businessContext?.flow || '').toUpperCase() === 'CATEGORY_UNLOCK';
  const currentSellerTypes = Array.isArray(existingSeller.sellerType)
    ? existingSeller.sellerType
    : [];

  if (action === 'MAP_EXISTING') {
    const targetCategoryId = String(payload.targetCategoryId || '').trim();
    if (!targetCategoryId) {
      const err = new Error('Please choose an existing classification to map this seller to.');
      err.statusCode = 400;
      throw err;
    }

    const targetCategory = await categoryRepository.findById(targetCategoryId, 'seller');
    if (!targetCategory) {
      const err = new Error('Selected target classification was not found.');
      err.statusCode = 404;
      throw err;
    }

    const addSubcategoryName = String(payload.addSubcategoryName || '').trim();
    if (addSubcategoryName) {
      const existingSubs = Array.isArray(targetCategory.subcategories) ? targetCategory.subcategories : [];
      const alreadyExists = existingSubs.some(
        (s) => String(s || '').trim().toLowerCase() === addSubcategoryName.toLowerCase()
      );
      if (!alreadyExists) {
        await categoryService.updateCategoryService(
          targetCategory.id,
          { subcategories: [...existingSubs, addSubcategoryName] },
          'seller'
        );
      }
    }

    if (isCategoryUnlockFlow) {
      const approvalRemark =
        String(payload.comments || '').trim() ||
        `Custom classification "${catRequest.requestedName}" mapped to "${targetCategory.name}"${
          addSubcategoryName ? ` (Subcategory: ${addSubcategoryName})` : ''
        }. Please complete the required documents & details in Subscription to request final Admin approval before payment.`;

      const resolvedReq = await categoryRequestRepository.updateRequestStateById(catRequest.id, {
        status: 'MAPPED_EXISTING',
        resolvedCategoryId: targetCategory.id,
        resolvedCategoryName: targetCategory.name,
        resolvedSubcategoryName: addSubcategoryName || null,
        adminNotes: approvalRemark,
        resolvedBy: adminActor,
        resolvedAt: new Date(),
        businessContext: {
          ...(catRequest.businessContext || {}),
          role: 'SELLER',
          flow: 'CATEGORY_UNLOCK',
          stage: 'AWAITING_SELLER_DETAILS',
          targetCategoryId: targetCategory.id,
          targetCategoryName: targetCategory.name,
          action: 'MAPPED_EXISTING',
        },
      });

      return {
        action: 'MAP_EXISTING',
        categoryRequest: resolvedReq,
        category: targetCategory,
        seller: existingSeller,
      };
    }

    const mappedSellerTypes = Array.from(
      new Set([
        ...currentSellerTypes.filter((t) => String(t).trim().toUpperCase() !== 'OTHER'),
        targetCategory.id,
      ])
    );

    const approvalRemark =
      String(payload.comments || '').trim() ||
      `Custom classification "${catRequest.requestedName}" mapped to "${targetCategory.name}"${
        addSubcategoryName ? ` (Subcategory: ${addSubcategoryName})` : ''
      }. Please complete the category compliance fields and required documents, then resubmit for final Admin approval.`;

    const resolvedReq = await categoryRequestRepository.resolveById(catRequest.id, {
      status: 'MAPPED_EXISTING',
      resolvedCategoryId: targetCategory.id,
      resolvedCategoryName: targetCategory.name,
      resolvedSubcategoryName: addSubcategoryName || null,
      adminNotes: approvalRemark,
      resolvedBy: adminActor,
    });

    await syncSellerApplicationCategoryResolution(userId, targetCategory);
    await userRepository.update(userId, { sellerOnboarded: true, sellerStatus: 'Details Required' }).catch(() => {});
    const updatedSeller = await profileRepository.updateSellerById(existingSeller.id, {
      sellerType: mappedSellerTypes,
      status: 'Details Required',
      comments: approvalRemark,
      categoryDetails: {
        ...(existingSeller.categoryDetails || {}),
        resolvedCategoryMapping: {
          action: 'MAPPED_EXISTING',
          requestedName: catRequest.requestedName,
          resolvedCategoryId: targetCategory.id,
          resolvedCategoryName: targetCategory.name,
          resolvedSubcategoryName: addSubcategoryName || null,
          stage: 'AWAITING_SELLER_DETAILS',
        },
      },
    });

    return {
      action: 'MAP_EXISTING',
      categoryRequest: resolvedReq,
      category: targetCategory,
      seller: updatedSeller,
    };
  }

  if (action === 'CREATE_NEW') {
    const newName = String(payload.categoryName || catRequest.requestedName || '').trim();
    if (!newName) {
      const err = new Error('New category name is required.');
      err.statusCode = 400;
      throw err;
    }

    const existingSellerCats = await categoryRepository.findAllWithPlans('seller');
    const duplicate = existingSellerCats.find(
      (c) => String(c.name || '').trim().toLowerCase() === newName.toLowerCase()
    );
    if (duplicate) {
      const err = new Error(
        `Category "${duplicate.name}" already exists. Use "Map to Existing" instead.`
      );
      err.statusCode = 409;
      throw err;
    }

    const parsedSubcategories = Array.isArray(payload.subcategories)
      ? payload.subcategories.map((s) => String(s).trim()).filter(Boolean)
      : String(payload.subcategories || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const createdCategory = await categoryService.createCategoryService(
      {
        role: 'seller',
        name: newName,
        description:
          payload.description !== undefined
            ? String(payload.description || '').trim()
            : catRequest.description || `Admin-approved seller classification: ${newName}`,
        planId: payload.planId || 'SELLER_ANNUAL',
        subcategories: parsedSubcategories,
        requiredDocuments:
          Array.isArray(payload.requiredDocuments) && payload.requiredDocuments.length > 0
            ? payload.requiredDocuments
            : [{ type: 'ID_PROOF', required: true }],
        formSchema: Array.isArray(payload.formSchema) ? payload.formSchema : [],
        onboardingSchema: Array.isArray(payload.onboardingSchema) ? payload.onboardingSchema : [],
        imageUrl: payload.imageUrl ? String(payload.imageUrl).trim() : '',
        showOnBuyerHome: payload.showOnBuyerHome !== undefined ? Boolean(payload.showOnBuyerHome) : true,
        sortOrder: Number.isFinite(Number(payload.sortOrder))
          ? Number(payload.sortOrder)
          : existingSellerCats.length + 1,
        isActive: true,
      },
      'seller'
    );

    if (isCategoryUnlockFlow) {
      const approvalRemark =
        String(payload.comments || '').trim() ||
        `New classification "${createdCategory.name}" created. Please upload the required documents & complete the compliance details in Subscription for final Admin approval before payment.`;

      const resolvedReq = await categoryRequestRepository.updateRequestStateById(catRequest.id, {
        status: 'APPROVED_NEW',
        resolvedCategoryId: createdCategory.id,
        resolvedCategoryName: createdCategory.name,
        adminNotes: approvalRemark,
        resolvedBy: adminActor,
        resolvedAt: new Date(),
        businessContext: {
          ...(catRequest.businessContext || {}),
          role: 'SELLER',
          flow: 'CATEGORY_UNLOCK',
          stage: 'AWAITING_SELLER_DETAILS',
          targetCategoryId: createdCategory.id,
          targetCategoryName: createdCategory.name,
          action: 'APPROVED_NEW',
        },
      });

      return {
        action: 'CREATE_NEW',
        categoryRequest: resolvedReq,
        category: createdCategory,
        seller: existingSeller,
      };
    }

    const nextSellerTypes = Array.from(
      new Set([
        ...currentSellerTypes.filter((t) => String(t).trim().toUpperCase() !== 'OTHER'),
        createdCategory.id,
      ])
    );

    const approvalRemark =
      String(payload.comments || '').trim() ||
      `New classification "${createdCategory.name}" created. Please complete the category compliance fields and required documents, then resubmit for final Admin approval.`;

    const resolvedReq = await categoryRequestRepository.resolveById(catRequest.id, {
      status: 'APPROVED_NEW',
      resolvedCategoryId: createdCategory.id,
      resolvedCategoryName: createdCategory.name,
      adminNotes: approvalRemark,
      resolvedBy: adminActor,
    });

    await syncSellerApplicationCategoryResolution(userId, createdCategory);
    await userRepository.update(userId, { sellerOnboarded: true, sellerStatus: 'Details Required' }).catch(() => {});
    const updatedSeller = await profileRepository.updateSellerById(existingSeller.id, {
      sellerType: nextSellerTypes,
      status: 'Details Required',
      comments: approvalRemark,
      categoryDetails: {
        ...(existingSeller.categoryDetails || {}),
        resolvedCategoryMapping: {
          action: 'APPROVED_NEW',
          requestedName: catRequest.requestedName,
          resolvedCategoryId: createdCategory.id,
          resolvedCategoryName: createdCategory.name,
          stage: 'AWAITING_SELLER_DETAILS',
        },
      },
    });

    return {
      action: 'CREATE_NEW',
      categoryRequest: resolvedReq,
      category: createdCategory,
      seller: updatedSeller,
    };
  }

  // REJECT action
  const rejectComments =
    String(payload.comments || '').trim() ||
    `Requested classification "${catRequest.requestedName}" was declined as not eligible for this marketplace.`;

  if (isCategoryUnlockFlow) {
    const resolvedReq = await categoryRequestRepository.updateRequestStateById(catRequest.id, {
      status: 'REJECTED',
      adminNotes: rejectComments,
      resolvedBy: adminActor,
      resolvedAt: new Date(),
      businessContext: {
        ...(catRequest.businessContext || {}),
        role: 'SELLER',
        flow: 'CATEGORY_UNLOCK',
        stage: 'REJECTED',
      },
    });
    return {
      action: 'REJECT',
      categoryRequest: resolvedReq,
      category: null,
      seller: existingSeller,
    };
  }

  const resolvedReq = await categoryRequestRepository.resolveById(catRequest.id, {
    status: 'REJECTED',
    adminNotes: rejectComments,
    resolvedBy: adminActor,
  });

  const updatedSeller = await profileRepository.updateSellerById(existingSeller.id, {
    status: 'Rejected',
    comments: rejectComments,
  });

  return {
    action: 'REJECT',
    categoryRequest: resolvedReq,
    category: null,
    seller: updatedSeller,
  };
};

/**
 * Service: Admin final approval/rejection for a Seller Category Unlock request
 * Enables Razorpay payment for the seller ONLY after Admin clicks Approve.
 */
export const approveSellerCategoryUnlockRequestService = async (
  sellerId,
  requestId,
  payload = {},
  adminUser = null
) => {
  const cleanReqId = String(requestId || '').trim();
  const decision = String(payload.decision || payload.status || 'APPROVED').trim().toUpperCase();
  if (!['APPROVED', 'REJECTED'].includes(decision)) {
    const err = new Error('Invalid decision. Expected APPROVED or REJECTED.');
    err.statusCode = 400;
    throw err;
  }

  const existingSeller =
    (await profileRepository.findSellerById(sellerId)) ||
    (await profileRepository.findSellerByUserId(sellerId));
  if (!existingSeller) {
    const err = new Error('Seller profile not found.');
    err.statusCode = 404;
    throw err;
  }

  const catRequest = await categoryRequestRepository.findById(cleanReqId);
  if (!catRequest || catRequest.userId !== existingSeller.userId) {
    const err = new Error('Category unlock request not found for this seller.');
    err.statusCode = 404;
    throw err;
  }

  const adminActor = adminUser?.email || adminUser?.id || 'admin';
  const notes =
    String(payload.comments || '').trim() ||
    (decision === 'APPROVED'
      ? `Approved for payment! You can now pay and unlock "${catRequest.resolvedCategoryName || catRequest.requestedName}".`
      : `Documents/details for "${catRequest.resolvedCategoryName || catRequest.requestedName}" need revision before payment.`);

  const updated = await categoryRequestRepository.updateRequestStateById(catRequest.id, {
    status: decision === 'APPROVED' ? 'APPROVED_FOR_PAYMENT' : 'REJECTED',
    adminNotes: notes,
    resolvedBy: adminActor,
    resolvedAt: new Date(),
    businessContext: {
      ...(catRequest.businessContext || {}),
      role: 'SELLER',
      flow: 'CATEGORY_UNLOCK',
      stage: decision === 'APPROVED' ? 'APPROVED_FOR_PAYMENT' : 'REJECTED',
      ...(decision === 'APPROVED'
        ? { finalApprovedAt: new Date().toISOString(), finalApprovedBy: adminActor }
        : { rejectedAt: new Date().toISOString(), rejectedBy: adminActor }),
    },
  });

  // If an already-paid seller's profile status was previously overwritten to Pending Review
  // during an unlock attempt, restore it cleanly to Approved upon final unlock approval.
  if (
    decision === 'APPROVED' &&
    String(existingSeller.categoryDetails?.adminStatus || '') === 'Pending Review'
  ) {
    const userRecord = await userRepository.findById(existingSeller.userId).catch(() => null);
    if (userRecord?.sellerPaid) {
      await profileRepository
        .updateSellerProfile(existingSeller.userId, {
          categoryDetails: {
            ...(existingSeller.categoryDetails || {}),
            adminStatus: 'Approved',
          },
        })
        .catch(() => {});
    }
  }

  return {
    decision,
    categoryRequest: updated,
    seller: existingSeller,
  };
};

/**
 * Sync latest BUYER application record after "Other" category resolution so Stage 2
 * awaits Admin-configured compliance fields & required documents before final approval.
 */
const syncBuyerApplicationCategoryResolution = async (userId, resolvedCategory) => {
  const latestApp = await applicationRepository.findLatestByUserIdAndRole(userId, 'BUYER');
  if (!latestApp) return null;

  const currentPayload =
    latestApp.profilePayload && typeof latestApp.profilePayload === 'object'
      ? latestApp.profilePayload
      : {};
  const nextPayload = {
    ...currentPayload,
    buyerType: resolvedCategory?.name || currentPayload.buyerType,
    buyerCategoryId: resolvedCategory?.id || currentPayload.buyerCategoryId,
    selectedCategories: [resolvedCategory?.name || latestApp.subType].filter(Boolean),
  };

  await applicationRepository.upsert(latestApp.id, {
    userId,
    role: 'BUYER',
    subType: String(resolvedCategory?.name || latestApp.subType || 'Buyer').slice(0, 255),
    profilePayload: nextPayload,
  });

  return latestApp;
};

/**
 * Resolve a Buyer's "Other" custom classification request from Admin Portal.
 * Actions: MAP_EXISTING | CREATE_NEW | REJECT
 */
export const resolveBuyerCategoryRequestService = async (buyerId, payload = {}, adminUser = null) => {
  const cleanId = String(buyerId || '').replace(/[<>]/g, '').trim();
  const action = String(payload.action || '').trim().toUpperCase();

  if (!['MAP_EXISTING', 'CREATE_NEW', 'REJECT'].includes(action)) {
    const err = new Error('Invalid action. Expected MAP_EXISTING, CREATE_NEW, or REJECT.');
    err.statusCode = 400;
    throw err;
  }

  const existingBuyer =
    (await profileRepository.findBuyerById(cleanId)) ||
    (await profileRepository.findBuyerByUserId(cleanId));

  if (!existingBuyer) {
    const err = new Error('Buyer profile not found.');
    err.statusCode = 404;
    throw err;
  }

  const userId = existingBuyer.userId;
  let catRequest = payload.requestId
    ? await categoryRequestRepository.findById(payload.requestId)
    : await categoryRequestRepository.findLatestBuyerByUserId(userId);

  const requestedNameFallback =
    catRequest?.requestedName ||
    existingBuyer.categoryDetails?.otherCategoryRequest?.requestedName ||
    payload.categoryName ||
    'Custom Buyer Classification';

  if (!catRequest) {
    catRequest = await categoryRequestRepository.upsertPendingRequest({
      userId,
      sellerProfileId: null,
      requestedName: requestedNameFallback,
      description: existingBuyer.categoryDetails?.otherCategoryRequest?.description || '',
      businessContext: { role: 'BUYER', buyerProfileId: existingBuyer.id },
    });
  }

  const adminActor = adminUser?.email || adminUser?.id || 'admin';

  if (action === 'MAP_EXISTING') {
    const targetCategoryId = String(payload.targetCategoryId || '').trim();
    if (!targetCategoryId) {
      const err = new Error('Please choose an existing buyer classification to map this buyer to.');
      err.statusCode = 400;
      throw err;
    }

    const targetCategory = await categoryRepository.findById(targetCategoryId, 'buyer');
    if (!targetCategory) {
      const err = new Error('Selected target buyer classification was not found.');
      err.statusCode = 404;
      throw err;
    }

    const addSubcategoryName = String(payload.addSubcategoryName || '').trim();
    if (addSubcategoryName) {
      const existingSubs = Array.isArray(targetCategory.subcategories) ? targetCategory.subcategories : [];
      const alreadyExists = existingSubs.some(
        (s) => String(s || '').trim().toLowerCase() === addSubcategoryName.toLowerCase()
      );
      if (!alreadyExists) {
        await categoryService.updateCategoryService(
          targetCategory.id,
          { subcategories: [...existingSubs, addSubcategoryName] },
          'buyer'
        );
      }
    }

    const approvalRemark =
      String(payload.comments || '').trim() ||
      `Custom buyer classification "${catRequest.requestedName}" mapped to "${targetCategory.name}"${
        addSubcategoryName ? ` (Subcategory: ${addSubcategoryName})` : ''
      }. Please complete the category compliance fields and required documents, then resubmit for final Admin approval.`;

    const resolvedReq = await categoryRequestRepository.resolveById(catRequest.id, {
      status: 'MAPPED_EXISTING',
      resolvedCategoryId: targetCategory.id,
      resolvedCategoryName: targetCategory.name,
      resolvedSubcategoryName: addSubcategoryName || null,
      adminNotes: approvalRemark,
      resolvedBy: adminActor,
    });

    await syncBuyerApplicationCategoryResolution(userId, targetCategory);
    await userRepository.update(userId, { buyerOnboarded: true, buyerStatus: 'Details Required' }).catch(() => {});

    const updatedBuyer = await profileRepository.updateBuyerById(existingBuyer.id, {
      buyerCategoryId: targetCategory.id,
      buyerType: targetCategory.name,
      status: 'Details Required',
      comments: approvalRemark,
      categoryDetails: {
        ...(existingBuyer.categoryDetails || {}),
        resolvedCategoryMapping: {
          action: 'MAPPED_EXISTING',
          requestedName: catRequest.requestedName,
          resolvedCategoryId: targetCategory.id,
          resolvedCategoryName: targetCategory.name,
          resolvedSubcategoryName: addSubcategoryName || null,
          stage: 'AWAITING_BUYER_DETAILS',
        },
      },
    });

    return {
      action: 'MAP_EXISTING',
      categoryRequest: resolvedReq,
      category: targetCategory,
      buyer: updatedBuyer,
    };
  }

  if (action === 'CREATE_NEW') {
    const newName = String(payload.categoryName || catRequest.requestedName || '').trim();
    if (!newName) {
      const err = new Error('New classification name is required.');
      err.statusCode = 400;
      throw err;
    }

    const existingDup = await categoryRepository.findDuplicateCategory({
      name: newName,
      role: 'buyer',
    });

    const parsedBuyerSubcategories = Array.isArray(payload.subcategories)
      ? payload.subcategories.map((s) => String(s).trim()).filter(Boolean)
      : String(payload.subcategories || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const createdCategory = existingDup
      ? existingDup
      : await categoryService.createCategoryService(
          {
            role: 'buyer',
            name: newName,
            description: String(
              payload.description !== undefined ? payload.description : catRequest.description || ''
            ).trim(),
            planId: payload.planId || 'BUYER_ANNUAL',
            subcategories: parsedBuyerSubcategories.length > 0 ? parsedBuyerSubcategories : [newName],
            requiredDocuments: Array.isArray(payload.requiredDocuments)
              ? payload.requiredDocuments
              : [],
            onboardingSchema: Array.isArray(payload.onboardingSchema) ? payload.onboardingSchema : [],
            requiresBusinessName:
              payload.requiresBusinessName !== undefined ? Boolean(payload.requiresBusinessName) : true,
            ...(payload.maxKg !== undefined || payload.quantityLimits !== undefined
              ? {
                  ...(payload.quantityLimits !== undefined ? { quantityLimits: payload.quantityLimits } : {}),
                  ...(payload.maxKg !== undefined
                    ? { maxKg: Number(payload.maxKg) > 0 ? Math.round(Number(payload.maxKg)) : null }
                    : {}),
                }
              : {}),
            isActive: true,
          },
          'buyer'
        );

    const approvalRemark =
      String(payload.comments || '').trim() ||
      (existingDup
        ? `Custom buyer classification "${catRequest.requestedName}" matched to existing category "${createdCategory.name}". Please complete the category compliance fields and required documents, then resubmit for final Admin approval.`
        : `New buyer classification "${createdCategory.name}" created. Please complete the category compliance fields and required documents, then resubmit for final Admin approval.`);

    const resolvedReq = await categoryRequestRepository.resolveById(catRequest.id, {
      status: existingDup ? 'MAPPED_EXISTING' : 'APPROVED_NEW',
      resolvedCategoryId: createdCategory.id,
      resolvedCategoryName: createdCategory.name,
      adminNotes: approvalRemark,
      resolvedBy: adminActor,
    });

    await syncBuyerApplicationCategoryResolution(userId, createdCategory);
    await userRepository.update(userId, { buyerOnboarded: true, buyerStatus: 'Details Required' }).catch(() => {});

    const updatedBuyer = await profileRepository.updateBuyerById(existingBuyer.id, {
      buyerCategoryId: createdCategory.id,
      buyerType: createdCategory.name,
      status: 'Details Required',
      comments: approvalRemark,
      categoryDetails: {
        ...(existingBuyer.categoryDetails || {}),
        resolvedCategoryMapping: {
          action: existingDup ? 'MAPPED_EXISTING' : 'APPROVED_NEW',
          requestedName: catRequest.requestedName,
          resolvedCategoryId: createdCategory.id,
          resolvedCategoryName: createdCategory.name,
          stage: 'AWAITING_BUYER_DETAILS',
        },
      },
    });

    return {
      action: 'CREATE_NEW',
      categoryRequest: resolvedReq,
      category: createdCategory,
      buyer: updatedBuyer,
    };
  }

  const rejectComments =
    String(payload.comments || '').trim() ||
    `Requested buyer classification "${catRequest.requestedName}" was declined.`;

  const resolvedReq = await categoryRequestRepository.resolveById(catRequest.id, {
    status: 'REJECTED',
    adminNotes: rejectComments,
    resolvedBy: adminActor,
  });

  const updatedBuyer = await profileRepository.updateBuyerById(existingBuyer.id, {
    status: 'Rejected',
    comments: rejectComments,
  });

  return {
    action: 'REJECT',
    categoryRequest: resolvedReq,
    category: null,
    buyer: updatedBuyer,
  };
};

const formatAdminPlan = (p) => {
  const priceRupees = Math.round(Number(p.priceInPaise || 0) / 100);
  const roleUpper = String(p.role || 'SELLER').toUpperCase();
  const idUpper = String(p.id || '').toUpperCase();
  const sellerSlots =
    p.sellerSlots != null
      ? Number(p.sellerSlots)
      : roleUpper === 'BUYER'
        ? 10
        : null;
  return {
    id: p.id,
    name: p.name,
    role: roleUpper,
    priceInPaise: Number(p.priceInPaise || 0),
    priceRupees,
    price: `₹${priceRupees}`,
    currency: p.currency || 'INR',
    durationDays: Number(p.durationDays || 365),
    sellerSlots,
    period:
      idUpper === 'BUYER_TOPUP_10'
        ? `per +${sellerSlots || 10} sellers pack`
        : `${Number(p.durationDays || 365)} days`,
    target: p.description || '',
    description: p.description || '',
    badge: idUpper === 'SELLER_ANNUAL' ? 'Seller Plan' : idUpper === 'BUYER_TOPUP_10' ? 'Slot Top-up' : 'Buyer Plan',
    status: p.isActive ? 'Active' : 'Inactive',
    isActive: Boolean(p.isActive),
    features: Array.isArray(p.features) ? p.features : [],
    updatedAt: p.updatedAt,
  };
};

export const getAdminPlansService = async () => {
  const rows = await planRepository.findAll();
  const order = { SELLER_ANNUAL: 1, BUYER_ANNUAL: 2, BUYER_TOPUP_10: 3 };
  rows.sort((a, b) => (order[a.id] || 99) - (order[b.id] || 99));
  return rows.map(formatAdminPlan);
};

export const updateAdminPlanService = async (planId, payload = {}) => {
  const normalizedId = String(planId || '').trim().toUpperCase();
  if (!normalizedId) {
    const err = new Error('Plan ID is required.');
    err.statusCode = 400;
    throw err;
  }

  await planRepository.ensureDefaultPlansExist();
  const existing = await planRepository.findById(normalizedId);
  if (!existing) {
    const err = new Error(`Membership plan "${normalizedId}" not found.`);
    err.statusCode = 404;
    throw err;
  }

  const updates = {};
  if (payload.name !== undefined) {
    const name = String(payload.name).trim();
    if (!name) {
      const err = new Error('Plan name cannot be empty.');
      err.statusCode = 400;
      throw err;
    }
    updates.name = name;
  }

  if (payload.description !== undefined || payload.target !== undefined) {
    updates.description = String(payload.description ?? payload.target ?? '').trim();
  }

  if (payload.priceInPaise !== undefined) {
    const paise = Math.round(Number(payload.priceInPaise));
    if (!Number.isFinite(paise) || paise < 100) {
      const err = new Error('Price must be at least ₹1 (100 paise).');
      err.statusCode = 400;
      throw err;
    }
    updates.priceInPaise = paise;
  } else if (payload.priceRupees !== undefined || payload.price !== undefined) {
    const rawStr = String(payload.priceRupees ?? payload.price ?? '').replace(/[^\d.]/g, '');
    const rupees = Number(rawStr);
    if (!Number.isFinite(rupees) || rupees < 1) {
      const err = new Error('Please enter a valid price in ₹ (minimum ₹1).');
      err.statusCode = 400;
      throw err;
    }
    updates.priceInPaise = Math.round(rupees * 100);
  }

  if (payload.durationDays !== undefined) {
    const days = Math.round(Number(payload.durationDays));
    if (!Number.isFinite(days) || days < 1) {
      const err = new Error('Duration days must be at least 1.');
      err.statusCode = 400;
      throw err;
    }
    updates.durationDays = days;
  }

  if (payload.sellerSlots !== undefined && payload.sellerSlots !== null && payload.sellerSlots !== '') {
    const slots = Math.round(Number(payload.sellerSlots));
    if (!Number.isFinite(slots) || slots < 1) {
      const err = new Error('Seller slots must be at least 1.');
      err.statusCode = 400;
      throw err;
    }
    updates.sellerSlots = slots;
  }

  if (payload.features !== undefined) {
    updates.features = Array.isArray(payload.features)
      ? payload.features.map((f) => String(f).trim()).filter(Boolean)
      : [];
  }

  if (payload.isActive !== undefined || payload.status !== undefined) {
    updates.isActive =
      payload.isActive !== undefined
        ? Boolean(payload.isActive)
        : String(payload.status || '').toLowerCase() === 'active';
  }

  const updated = await planRepository.updateById(normalizedId, updates);
  return formatAdminPlan(updated);
};

const ADMIN_BCRYPT_ROUNDS = 10;

/**
 * Service: Fetch authenticated Administrator profile from public.admin_users
 */
export const getAdminMeService = async (authUser = null) => {
  if (!authUser?.id) {
    const error = new Error('Administrator authentication required.');
    error.statusCode = 401;
    throw error;
  }

  const admin = await adminRepository.findById(authUser.id);
  if (!admin) {
    const error = new Error('Administrator account not found.');
    error.statusCode = 404;
    throw error;
  }

  if (!admin.isActive) {
    const error = new Error('Access denied. Administrator account is deactivated.');
    error.statusCode = 403;
    throw error;
  }

  return {
    success: true,
    user: {
      id: admin.id,
      email: admin.email,
      role: admin.role,
    },
  };
};

/**
 * Service: Change Password for Authenticated Administrator
 * @param {object} input
 * @param {object|null} [input.authUser] - Decoded JWT payload if present
 * @param {string} [input.email]
 * @param {string} input.currentPassword
 * @param {string} input.newPassword
 * @returns {Promise<{ success: boolean, message: string }>}
 */
export const adminChangePasswordService = async ({
  authUser,
  email,
  currentPassword,
  newPassword,
} = {}) => {
  const cur = String(currentPassword || '');
  const next = String(newPassword || '');

  if (!cur || !next) {
    const error = new Error('Current password and new password are required.');
    error.statusCode = 400;
    throw error;
  }

  if (next.length < 8) {
    const error = new Error('New password must be at least 8 characters.');
    error.statusCode = 400;
    throw error;
  }

  const cleanEmail = String(email || authUser?.email || '').trim().toLowerCase();
  let admin = null;

  if (
    authUser?.id &&
    (authUser?.isAdmin ||
      ALLOWED_ADMIN_ROLES.some((r) => r.toUpperCase() === String(authUser?.role || '').toUpperCase()))
  ) {
    admin = await adminRepository.findById(authUser.id);
  } else if (cleanEmail) {
    admin = await adminRepository.findByEmail(cleanEmail);
  } else {
    const error = new Error('Authentication or admin email is required.');
    error.statusCode = 401;
    throw error;
  }

  if (!admin) {
    const error = new Error('Admin account not found.');
    error.statusCode = 404;
    throw error;
  }

  if (!admin.isActive) {
    const error = new Error('Access denied. Administrator account is deactivated.');
    error.statusCode = 403;
    throw error;
  }

  const isMatch = await bcrypt.compare(cur, admin.password);
  if (!isMatch) {
    const error = new Error('Current password is incorrect.');
    error.statusCode = 401;
    throw error;
  }

  if (cur === next) {
    const error = new Error('New password must be different from your current password.');
    error.statusCode = 400;
    throw error;
  }

  const hashedPassword = await bcrypt.hash(next, ADMIN_BCRYPT_ROUNDS);
  await adminRepository.update(admin.id, { password: hashedPassword });

  console.log(`[ADMIN AUTH] Password changed for ${admin.email}`);

  return {
    success: true,
    message: 'Admin password updated successfully.',
  };
};
