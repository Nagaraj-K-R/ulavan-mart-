import * as enquiryRepository from '../repositories/enquiry.repository.js';
import * as buyerRepository from '../repositories/buyer.repository.js';
import * as productRepository from '../repositories/product.repository.js';

/**
 * Create a Buyer -> Seller product enquiry and enforce Seller access slot entitlement
 */
export const createEnquiryService = async ({
  buyerId,
  productId,
  productTitle,
  productCategory,
  sellerId,
  requestedQuantity,
  unit,
  deliveryLocation,
  targetPrice,
  message,
}) => {
  if (!buyerId) {
    const error = new Error('Authentication required.');
    error.statusCode = 401;
    throw error;
  }

  const cleanMessage = String(message || '').trim();
  if (cleanMessage.length < 3) {
    const error = new Error('Please enter an enquiry message (at least 3 characters).');
    error.statusCode = 400;
    throw error;
  }

  let resolvedSellerId = sellerId;
  let resolvedTitle = productTitle;
  let resolvedCategory = productCategory;

  if (productId) {
    const product = await productRepository.findById(productId);
    if (product) {
      resolvedSellerId = resolvedSellerId || product.sellerId;
      resolvedTitle = resolvedTitle || product.name;
      resolvedCategory = resolvedCategory || product.category;
    }
  }

  if (!resolvedSellerId) {
    const error = new Error('Target Seller ID could not be resolved for this enquiry.');
    error.statusCode = 400;
    throw error;
  }

  if (resolvedSellerId === buyerId) {
    const error = new Error('You cannot send an enquiry to your own product listing.');
    error.statusCode = 400;
    throw error;
  }

  const { alreadyUnlocked, accessState } = await buyerRepository.ensureBuyerCanAccessSeller({
    buyerId,
    sellerId: resolvedSellerId,
  });

  // [MOQ_ROLE_TIER_FEATURE] Record pending MOQ tier notification if buyer asks for > their current kg limit
  const moqUpgradePending = await buyerRepository
    .recordPendingMoqUpgradeIfNeeded({
      buyerId,
      requestedQty: requestedQuantity,
      unit: unit || 'kg',
      productTitle: resolvedTitle || 'Product',
    })
    .catch(() => null);

  const existing = await enquiryRepository.findExistingThread({
    buyerId,
    sellerId: resolvedSellerId,
  });
  if (existing) {
    const isDifferentProduct = productId && existing.productId !== productId && resolvedTitle;
    const msgToAppend = isDifferentProduct
      ? `[Regarding: ${resolvedTitle}] ${cleanMessage}`
      : cleanMessage;
    const appended = await enquiryRepository.appendMessage({
      enquiryId: existing.id,
      senderId: buyerId,
      senderRole: 'BUYER',
      message: msgToAppend,
      nextStatus: 'SENT',
      ...(isDifferentProduct ? { productId, productTitle: resolvedTitle, productCategory: resolvedCategory } : {}),
    });
    const allMessages = await enquiryRepository.findMessagesByEnquiryId(existing.id);
    return {
      success: true,
      alreadyUnlocked,
      reusedThread: true,
      access: accessState,
      moqUpgradePending,
      data: {
        ...(appended?.enquiry || existing),
        messages: allMessages,
      },
    };
  }

  const { enquiry, messages } = await enquiryRepository.createEnquiryWithMessage({
    buyerId,
    sellerId: resolvedSellerId,
    productId: productId || null,
    productTitle: resolvedTitle || 'Agricultural Product',
    productCategory: resolvedCategory || 'Agricultural Products',
    requestedQuantity: requestedQuantity ? String(requestedQuantity) : null,
    unit: unit || 'kg',
    deliveryLocation: deliveryLocation || null,
    targetPrice: targetPrice || null,
    message: cleanMessage,
  });

  return {
    success: true,
    alreadyUnlocked,
    access: accessState,
    moqUpgradePending,
    data: {
      ...enquiry,
      messages,
    },
  };
};

export const getBuyerEnquiriesService = async (buyerId) => {
  const rows = await enquiryRepository.findByParticipant({ userId: buyerId, role: 'BUYER' });
  return { success: true, data: rows };
};

export const getSellerEnquiriesService = async (sellerId) => {
  const rows = await enquiryRepository.findByParticipant({ userId: sellerId, role: 'SELLER' });
  return { success: true, data: rows };
};

/**
 * Append a reply message to an enquiry thread (validated participant only)
 */
export const replyToEnquiryService = async ({ enquiryId, userId, message, requestedRole }) => {
  const enquiry = await enquiryRepository.findById(enquiryId);
  if (!enquiry) {
    const error = new Error('Enquiry not found.');
    error.statusCode = 404;
    throw error;
  }

  const isBuyer = enquiry.buyerId === userId;
  const isSeller = enquiry.sellerId === userId;

  if (!isBuyer && !isSeller) {
    const error = new Error('You are not authorized to reply to this enquiry.');
    error.statusCode = 403;
    throw error;
  }

  const cleanMessage = String(message || '').trim();
  if (!cleanMessage) {
    const error = new Error('Message text is required.');
    error.statusCode = 400;
    throw error;
  }

  const senderRole =
    requestedRole === 'SELLER' && isSeller
      ? 'SELLER'
      : requestedRole === 'BUYER' && isBuyer
      ? 'BUYER'
      : isSeller
      ? 'SELLER'
      : 'BUYER';

  const nextStatus = senderRole === 'SELLER' ? 'RESPONDED' : enquiry.status;
  const result = await enquiryRepository.appendMessage({
    enquiryId,
    senderId: userId,
    senderRole,
    message: cleanMessage,
    nextStatus,
  });

  return {
    success: true,
    data: result,
  };
};

export const updateEnquiryStatusService = async ({ enquiryId, userId, status }) => {
  const enquiry = await enquiryRepository.findById(enquiryId);
  if (!enquiry) {
    const error = new Error('Enquiry not found.');
    error.statusCode = 404;
    throw error;
  }
  if (enquiry.sellerId !== userId && enquiry.buyerId !== userId) {
    const error = new Error('Unauthorized to update enquiry status.');
    error.statusCode = 403;
    throw error;
  }

  const normalized = String(status || '').trim().toUpperCase();
  const validStatuses = ['SENT', 'SEEN', 'RESPONDED'];
  if (!validStatuses.includes(normalized)) {
    const error = new Error(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
    error.statusCode = 400;
    throw error;
  }

  const updated = await enquiryRepository.updateStatus(enquiryId, normalized);
  return { success: true, data: updated };
};

export const updateReviewAccessService = async ({ enquiryId, userId, allowReview }) => {
  const enquiry = await enquiryRepository.findById(enquiryId);
  if (!enquiry) {
    const error = new Error('Enquiry not found.');
    error.statusCode = 404;
    throw error;
  }
  if (enquiry.sellerId !== userId) {
    const error = new Error('Only the seller of this enquiry can grant or pause buyer review access.');
    error.statusCode = 403;
    throw error;
  }

  const updated = await enquiryRepository.updateReviewAccess(enquiryId, Boolean(allowReview));
  return {
    success: true,
    data: {
      ...updated,
      reviewAccessGranted: Boolean(updated?.reviewAllowed),
      canReview: Boolean(updated?.reviewAllowed),
    },
  };
};
