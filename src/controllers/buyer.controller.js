import * as onboardingService from '../services/onboarding.service.js';
import * as buyerRepository from '../repositories/buyer.repository.js';
import * as profileRepository from '../repositories/profile.repository.js';
import * as productRepository from '../repositories/product.repository.js';
import { reconcilePendingPaymentsForUserService } from '../services/payment.service.js';
import { assertAuthenticated, assertAuthorized } from '../utils/authGuard.js';
import { extractComplianceFromDetails } from '../utils/sellerCompliance.js';

/**
 * Controller: Get Buyer Marketplace (Gate 2 Guarded)
 * @route GET /api/v1/buyer/marketplace
 */
export const getMarketplace = async (req, res) => {
  try {
    const authUser = await assertAuthorized(req, {
      requireBuyerOnboarded: true,
    });

    const result = await onboardingService.getBuyerMarketplaceService(authUser.id);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to load buyer marketplace.',
    });
  }
};

/**
 * Controller: Get Buyer Access & Seller Slots State
 * @route GET /api/v1/buyer/access
 */
export const getBuyerAccess = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    await buyerRepository.ensureBuyerQuantityAccessTable().catch(() => {});
    await reconcilePendingPaymentsForUserService(authUser.id).catch(() => null);
    const accessState = await buyerRepository.getBuyerAccessState(authUser.id);
    return res.status(200).json({
      success: true,
      data: accessState,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch buyer access details.',
    });
  }
};

/**
 * Controller: Get Buyer Saved Product IDs
 * @route GET /api/v1/buyer/saved
 */
export const getSavedProducts = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const savedProductIds = await buyerRepository.getSavedProductIds(authUser.id);
    return res.status(200).json({
      success: true,
      data: savedProductIds,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch saved products.',
    });
  }
};

/**
 * Controller: Toggle Saved Product
 * @route POST /api/v1/buyer/saved/toggle
 */
export const toggleSavedProduct = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const productId = String(req.body?.productId || '').trim();
    if (!productId) {
      return res.status(400).json({
        success: false,
        message: 'productId is required.',
      });
    }
    const result = await buyerRepository.toggleSavedProduct(authUser.id, productId);
    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to toggle saved product.',
    });
  }
};

/**
 * Controller: Get Buyer Profile
 * @route GET /api/v1/buyer/profile
 */
export const getBuyerProfile = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const accessState = await buyerRepository.getBuyerAccessState(authUser.id);
    const profileObj = accessState.profile
      ? {
          ...accessState.profile,
          ...extractComplianceFromDetails(accessState.profile.categoryDetails),
        }
      : null;
    return res.status(200).json({
      success: true,
      data: {
        user: accessState.user,
        profile: profileObj,
      },
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to load buyer profile.',
    });
  }
};

/**
 * Controller: Update Buyer Profile
 * @route PUT /api/v1/buyer/profile
 */
export const updateBuyerProfile = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const body = req.body || {};
    const updatePayload = {};
    const allowedFields = [
      'buyerType',
      'businessName',
      'state',
      'district',
      'pinCode',
      'address',
      'categoryDetails',
    ];

    const existingAccess = await buyerRepository.getBuyerAccessState(authUser.id);
    const existingProfile = existingAccess?.profile || null;

    for (const key of allowedFields) {
      if (body[key] !== undefined) {
        updatePayload[key] = body[key];
      }
    }

    // Security: Prevent buyers from switching to an unapproved classification via profile update.
    if (existingProfile?.buyerType && updatePayload.buyerType !== undefined) {
      const requestedType = String(updatePayload.buyerType || '').trim();
      const allowedTypes = new Set();
      const collect = (val) => {
        if (!val) return;
        if (Array.isArray(val)) { val.forEach(collect); return; }
        String(val).split(',').forEach((p) => {
          const clean = String(p || '').trim().toLowerCase();
          if (clean) allowedTypes.add(clean);
        });
      };
      collect(existingProfile.buyerType);
      collect(existingProfile.categoryDetails?.buyerCategoryName);
      collect(existingProfile.categoryDetails?.buyerTypes);
      collect(existingProfile.categoryDetails?.unlockedCategories);
      if (requestedType && !allowedTypes.has(requestedType.toLowerCase())) {
        updatePayload.buyerType = existingProfile.buyerType;
      }
    }

    const compliancePatch = {};
    if (body.gstin !== undefined) {
      const cleanGstin = String(body.gstin || '').trim();
      compliancePatch.gstin = cleanGstin || null;
      compliancePatch.isGst = Boolean(cleanGstin || body.isGst === true || body.isGst === 'Yes');
    } else if (body.isGst !== undefined) {
      compliancePatch.isGst = body.isGst === true || body.isGst === 'Yes';
    }
    if (body.fssaiNumber !== undefined) {
      compliancePatch.fssaiNumber = String(body.fssaiNumber || '').trim() || null;
    }
    if (body.targetCommodities !== undefined) {
      compliancePatch.targetCommodities = String(body.targetCommodities || '').trim() || null;
    }
    if (body.procurementVolume !== undefined) {
      compliancePatch.procurementVolume = String(body.procurementVolume || '').trim() || null;
    }

    if (Object.keys(compliancePatch).length > 0) {
      updatePayload.categoryDetails = {
        ...(updatePayload.categoryDetails && typeof updatePayload.categoryDetails === 'object'
          ? updatePayload.categoryDetails
          : {}),
        ...compliancePatch,
      };
    }

    if (Object.keys(updatePayload).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid profile fields provided for update.',
      });
    }

    const updated = await profileRepository.upsertBuyer(authUser.id, {
      buyerType: updatePayload.buyerType || 'Individual',
      district: updatePayload.district || 'Tamil Nadu',
      ...updatePayload,
    });

    return res.status(200).json({
      success: true,
      data: updated
        ? {
            ...updated,
            ...extractComplianceFromDetails(updated.categoryDetails),
          }
        : updated,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to update buyer profile.',
    });
  }
};

// [MOQ_ROLE_TIER_FEATURE] Confirm MOQ tier unlock without changing buyer role
export const confirmMoqUpgrade = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const moqAccess = await buyerRepository.confirmPendingMoqUpgrade(authUser.id);
    return res.status(200).json({
      success: true,
      data: { moqAccess },
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to confirm product quantity access.',
    });
  }
};

/**
 * Controller: Record Buyer High-Quantity Access Confirmation ("access" table log)
 * @route POST /api/v1/buyer/quantity-access
 */
export const recordQuantityAccess = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const row = await buyerRepository.recordBuyerQuantityAccessLog(authUser, req.body || {});
    return res.status(201).json({
      success: true,
      data: row,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to record buyer quantity access log.',
    });
  }
};

/**
 * Controller: Ensure Buyer Seller Access (consumes 1 slot if new seller, 0 if already unlocked)
 * @route POST /api/v1/buyer/sellers/unlock
 */
export const unlockSellerAccess = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    let sellerId = String(req.body?.sellerId || '').trim();
    const productId = String(req.body?.productId || '').trim();

    if (!sellerId && productId) {
      const product = await productRepository.findById(productId);
      if (product?.sellerId) {
        sellerId = String(product.sellerId).trim();
      }
    }

    if (!sellerId) {
      return res.status(400).json({
        success: false,
        message: 'sellerId is required.',
      });
    }

    if (sellerId === authUser.id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot unlock your own seller profile.',
      });
    }

    const { alreadyUnlocked, accessState } = await buyerRepository.ensureBuyerCanAccessSeller({
      buyerId: authUser.id,
      sellerId,
    });

    return res.status(200).json({
      success: true,
      alreadyUnlocked,
      data: accessState,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      code: err.code || undefined,
      message: err.message || 'Failed to unlock seller contact access.',
    });
  }
};
