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

  // [MOQ_ROLE_TIER_FEATURE] Record pending MOQ tier notification & quantity_access row when qty exceeds buyer's category limit
  const moqUpgradePending = await buyerRepository
    .recordPendingMoqUpgradeIfNeeded({
      buyerId,
      requestedQty: requestedQuantity,
      unit: unit || 'kg',
      productTitle: resolvedTitle || 'Product',
      productId: productId || null,
    })
    .catch(() => null);

  await buyerRepository
    .recordBuyerQuantityAccessIfExceeded({
      buyerId,
      productId: productId || null,
      productTitle: resolvedTitle || 'Product',
      requestedQty: requestedQuantity,
      unit: unit || 'kg',
      source: 'CONNECT_CHAT_MODAL',
    })
    .catch(() => null);

  const existing = await enquiryRepository.findExistingThread({
    buyerId,
    sellerId: resolvedSellerId,
    productId: productId || null,
  });
  if (existing) {
    const appended = await enquiryRepository.appendMessage({
      enquiryId: existing.id,
      senderId: buyerId,
      senderRole: 'BUYER',
      message: cleanMessage,
      nextStatus: 'SENT',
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
  await enquiryRepository.touchUserPresence(buyerId).catch(() => {});
  const rows = await enquiryRepository.findByParticipant({ userId: buyerId, role: 'BUYER' });
  return { success: true, data: rows };
};

export const getSellerEnquiriesService = async (sellerId) => {
  await enquiryRepository.touchUserPresence(sellerId).catch(() => {});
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
  await enquiryRepository.touchUserPresence(userId).catch(() => {});
  const result = await enquiryRepository.appendMessage({
    enquiryId,
    senderId: userId,
    senderRole,
    message: cleanMessage,
    nextStatus,
  });

  if (senderRole === 'BUYER') {
    await buyerRepository
      .recordBuyerQuantityAccessIfExceeded({
        buyerId: userId,
        productId: enquiry.productId || null,
        productTitle: enquiry.productTitle || 'Product',
        requestedQty: enquiry.requestedQuantity || null,
        unit: enquiry.unit || 'kg',
        source: 'ENQUIRY_CHAT',
      })
      .catch(() => null);
  }

  return {
    success: true,
    data: result,
  };
};

export const ALLOWED_MESSAGE_REACTIONS = ['👍', '❤️', '😂', '😮', '🙏', '✅', '👎', '😢'];

/**
 * Edit an existing message (sender only, non-deleted)
 */
export const editEnquiryMessageService = async ({ enquiryId, messageId, userId, message }) => {
  const enquiry = await enquiryRepository.findById(enquiryId);
  if (!enquiry) {
    const error = new Error('Enquiry not found.');
    error.statusCode = 404;
    throw error;
  }
  if (enquiry.buyerId !== userId && enquiry.sellerId !== userId) {
    const error = new Error('You are not authorized to access this enquiry.');
    error.statusCode = 403;
    throw error;
  }

  const existing = await enquiryRepository.findMessageById(enquiryId, messageId);
  if (!existing) {
    const error = new Error('Message not found.');
    error.statusCode = 404;
    throw error;
  }
  if (existing.senderId !== userId) {
    const error = new Error('You can only edit your own messages.');
    error.statusCode = 403;
    throw error;
  }
  if (existing.isDeleted) {
    const error = new Error('Deleted messages cannot be edited.');
    error.statusCode = 400;
    throw error;
  }

  const cleanMessage = String(message || '').trim();
  if (!cleanMessage) {
    const error = new Error('Message text cannot be empty.');
    error.statusCode = 400;
    throw error;
  }
  if (cleanMessage.length > 2000) {
    const error = new Error('Message text must be 2000 characters or fewer.');
    error.statusCode = 400;
    throw error;
  }

  const updated = await enquiryRepository.editMessage({
    enquiryId,
    messageId,
    message: cleanMessage,
  });

  return {
    success: true,
    data: updated,
  };
};

/**
 * Soft-delete an existing message (sender only)
 */
export const deleteEnquiryMessageService = async ({ enquiryId, messageId, userId }) => {
  const enquiry = await enquiryRepository.findById(enquiryId);
  if (!enquiry) {
    const error = new Error('Enquiry not found.');
    error.statusCode = 404;
    throw error;
  }
  if (enquiry.buyerId !== userId && enquiry.sellerId !== userId) {
    const error = new Error('You are not authorized to access this enquiry.');
    error.statusCode = 403;
    throw error;
  }

  const existing = await enquiryRepository.findMessageById(enquiryId, messageId);
  if (!existing) {
    const error = new Error('Message not found.');
    error.statusCode = 404;
    throw error;
  }
  if (existing.senderId !== userId) {
    const error = new Error('You can only delete your own messages.');
    error.statusCode = 403;
    throw error;
  }

  const updated = await enquiryRepository.softDeleteMessage({ enquiryId, messageId });
  return {
    success: true,
    data: updated,
  };
};

/**
 * Toggle or remove an emoji reaction on a message (any thread participant)
 */
export const reactToEnquiryMessageService = async ({ enquiryId, messageId, userId, emoji }) => {
  const enquiry = await enquiryRepository.findById(enquiryId);
  if (!enquiry) {
    const error = new Error('Enquiry not found.');
    error.statusCode = 404;
    throw error;
  }
  if (enquiry.buyerId !== userId && enquiry.sellerId !== userId) {
    const error = new Error('You are not authorized to react to this enquiry.');
    error.statusCode = 403;
    throw error;
  }

  const existing = await enquiryRepository.findMessageById(enquiryId, messageId);
  if (!existing) {
    const error = new Error('Message not found.');
    error.statusCode = 404;
    throw error;
  }
  if (existing.isDeleted) {
    const error = new Error('Cannot react to a deleted message.');
    error.statusCode = 400;
    throw error;
  }

  const cleanEmoji = String(emoji || '').trim();
  if (cleanEmoji && !ALLOWED_MESSAGE_REACTIONS.includes(cleanEmoji)) {
    const error = new Error('Unsupported reaction emoji.');
    error.statusCode = 400;
    throw error;
  }

  const nextReactions = { ...(existing.reactions || {}) };
  if (!cleanEmoji || nextReactions[userId] === cleanEmoji) {
    delete nextReactions[userId];
  } else {
    nextReactions[userId] = cleanEmoji;
  }

  const updated = await enquiryRepository.updateMessageReactions({
    enquiryId,
    messageId,
    reactions: nextReactions,
  });

  return {
    success: true,
    data: updated,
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
