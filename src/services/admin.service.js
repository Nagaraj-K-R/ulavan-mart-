import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import * as adminRepository from '../repositories/admin.repository.js';
import * as profileRepository from '../repositories/profile.repository.js';
import * as categoryRepository from '../repositories/category.repository.js';
import * as paymentRepository from '../repositories/payment.repository.js';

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
  const [{ buyers, sellers, onboardedBuyerUsers = [] }, allPayments] = await Promise.all([
    profileRepository.findAllBuyersWithUserDetails(),
    paymentRepository.findAllWithUsers().catch(() => []),
  ]);

  const buyerUserIds = new Set();
  const formattedBuyers = [];

  // 1. Process actual buyer_profiles
  for (const bp of buyers) {
    buyerUserIds.add(bp.userId);
    const payInfo = resolveMemberPaymentDetails(allPayments, bp.userId, 'BUYER', bp.buyerPaid);

    let commodities = bp.targetCommodities;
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

    const operatingDistrict = bp.city
      ? `${bp.city}, ${bp.district}`
      : bp.district
      ? `${bp.district}, Tamil Nadu`
      : 'Tamil Nadu';

    const registeredDate = bp.createdAt
      ? new Date(bp.createdAt).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : 'Active';

    formattedBuyers.push({
      id: bp.id,
      userId: bp.userId,
      // Real user name strictly retrieved from users table (joined via bp.user_id = users.id)
      name: bp.userName || bp.businessName || 'Agri Mandi Buyer',
      businessName: bp.businessName || '',
      contactName: bp.userName || 'Procurement Desk',
      phone: bp.userMobile || '',
      email: bp.userEmail || '',
      district: bp.district || 'Coimbatore',
      operatingDistrict,
      buyerType: bp.buyerType || 'Business / Mandi Trader',
      sellersViewable: `0 / ${Number(bp.sellerSlotsLimit || 10)}`,
      subscriptionStatus: payInfo.subscriptionLabel,
      buyerPaid: payInfo.isPaid,
      isPaid: payInfo.isPaid,
      payment: payInfo.payment,
      amount: payInfo.amount,
      transactionId: payInfo.transactionId,
      invoiceNumber: payInfo.invoiceNumber,
      paymentMethod: payInfo.paymentMethod,
      paidAt: payInfo.paidAt,
      status: payInfo.isPaid ? 'Active' : 'Payment Pending',
      registeredDate,
      interestCommodities: commodities,
      procurementVolume: bp.procurementVolume || bp.categoryDetails?.individualVolume || 'Regular',
      isGst: Boolean(bp.isGst),
      gstin: bp.gstin || bp.categoryDetails?.mfgGstin || bp.categoryDetails?.resellerGstin || '',
      fssaiNumber: bp.fssaiNumber || '',
      address: bp.address || '',
      sourceTable: 'buyer_profiles',
    });
  }

  // 2. Also check seller_profiles for any users with buyer_onboarded or profiles as requested by user
  for (const sp of sellers) {
    if (!buyerUserIds.has(sp.userId) && sp.buyerOnboarded) {
      buyerUserIds.add(sp.userId);
      const payInfo = resolveMemberPaymentDetails(allPayments, sp.userId, 'BUYER', true);

      const registeredDate = sp.createdAt
        ? new Date(sp.createdAt).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })
        : 'Active';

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
        sellersViewable: '0 / 10',
        subscriptionStatus: payInfo.subscriptionLabel,
        buyerPaid: payInfo.isPaid,
        isPaid: payInfo.isPaid,
        payment: payInfo.payment,
        status: 'Active',
        registeredDate,
        interestCommodities: sp.primaryProducts || 'Paddy, Organic Vegetables, Millets',
        procurementVolume: sp.capacity || 'Regular',
        isGst: Boolean(sp.isGst),
        gstin: sp.gstin || '',
        fssaiNumber: sp.fssaiNumber || '',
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
        status: payInfo.isPaid ? 'Active' : 'Payment Pending',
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

  return formattedBuyers;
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

  // Map latest seller application per userId
  const latestAppByUser = new Map();
  for (const app of sellerApps) {
    if (!latestAppByUser.has(app.userId)) {
      latestAppByUser.set(app.userId, app);
    }
  }

  // Group uploaded documents per userId
  const docsByUser = new Map();
  for (const doc of uploadedDocs) {
    if (!docsByUser.has(doc.userId)) {
      docsByUser.set(doc.userId, []);
    }
    docsByUser.get(doc.userId).push(doc);
  }

  const sellerUserIds = new Set();

  const categoryNameMap = new Map();
  for (const cat of allCategories) {
    categoryNameMap.set(cat.id, cat.name);
    if (cat.code) categoryNameMap.set(cat.code, cat.name);
  }

  const formattedSellers = sellers.map((sp) => {
    sellerUserIds.add(sp.userId);
    const details = sp.categoryDetails || {};
    const app = latestAppByUser.get(sp.userId);
    const payInfo = resolveMemberPaymentDetails(allPayments, sp.userId, 'SELLER', sp.sellerPaid);

    const sellerTypes = Array.isArray(sp.sellerType)
      ? sp.sellerType.map((code) => categoryNameMap.get(code) || SELLER_CATEGORY_LABELS[code] || code)
      : sp.sellerType
      ? [categoryNameMap.get(sp.sellerType) || SELLER_CATEGORY_LABELS[sp.sellerType] || sp.sellerType]
      : ['Agricultural Products'];

    const uiStatus =
      details.adminStatus ||
      (app?.overallStatus && APP_STATUS_TO_UI[app.overallStatus.toUpperCase()]) ||
      (payInfo.isPaid ? 'Pending Review' : 'Payment Pending');

    const address =
      sp.farmAddress ||
      [sp.village, sp.district, sp.pinCode].filter(Boolean).join(', ') ||
      'Tamil Nadu';

    const certifications = buildSellerCertifications({
      userId: sp.userId,
      profileId: sp.id,
      appDocuments: app?.documents,
      userDocs: docsByUser.get(sp.userId) || [],
      gstin: sp.gstin,
      fssaiNumber: sp.fssaiNumber,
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

    return {
      id: sp.id,
      userId: sp.userId,
      businessName: sp.businessName || sp.userName || 'Direct Farm Producer',
      sellerType: sellerTypes.join(', '),
      contactName: sp.userName || 'Primary Cultivator',
      phone: sp.userMobile || '',
      email: sp.userEmail || '',
      district: sp.district || 'Coimbatore',
      village: sp.village || '',
      pinCode: sp.pinCode || '',
      subscription: payInfo.subscriptionLabel,
      sellerPaid: payInfo.isPaid,
      isPaid: payInfo.isPaid,
      payment: payInfo.payment,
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
      isGst: Boolean(sp.isGst),
      gstin: sp.gstin || '',
      fssaiNumber: sp.fssaiNumber || '',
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

      formattedSellers.push({
        id: `USR_${u.id.replace('usr_', '').slice(0, 8).toUpperCase()}`,
        userId: u.id,
        businessName: u.name || 'Registered Cultivator',
        sellerType: 'Farmer & Cultivators',
        contactName: u.name || 'Primary Cultivator',
        phone: u.mobile || '',
        email: u.email || '',
        district: 'Tamil Nadu',
        village: '',
        pinCode: '',
        subscription: payInfo.subscriptionLabel,
        sellerPaid: payInfo.isPaid,
        isPaid: payInfo.isPaid,
        payment: payInfo.payment,
        amount: payInfo.amount,
        transactionId: payInfo.transactionId,
        invoiceNumber: payInfo.invoiceNumber,
        paymentMethod: payInfo.paymentMethod,
        paidAt: payInfo.paidAt,
        status:
          (app?.overallStatus && APP_STATUS_TO_UI[app.overallStatus.toUpperCase()]) ||
          (payInfo.isPaid ? 'Pending Review' : 'Payment Pending'),
        address: 'Tamil Nadu',
        productsOffered: 'Direct Agricultural Harvest',
        certifications,
        registeredDate,
        isGst: false,
        gstin: '',
        fssaiNumber: '',
      });
    }
  }

  return formattedSellers;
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
