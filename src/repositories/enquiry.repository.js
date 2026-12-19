import crypto from 'node:crypto';
import { eq, and, desc, asc, inArray } from 'drizzle-orm';
import { db } from '../config/db.js';
import {
  enquiries,
  enquiryMessages,
  users,
  buyerProfiles,
  sellerProfiles,
} from '../models/schema.js';

/**
 * Create a new enquiry along with its initial message row
 */
export const createEnquiryWithMessage = async (data) => {
  const now = new Date();
  const enquiryId = data.id || `ENQ_${Date.now()}_${crypto.randomInt(1000, 9999)}`;

  const [created] = await db
    .insert(enquiries)
    .values({
      id: enquiryId,
      buyerId: data.buyerId,
      sellerId: data.sellerId,
      productId: data.productId || null,
      productTitle: data.productTitle,
      productCategory: data.productCategory || 'Agricultural Products',
      requestedQuantity: data.requestedQuantity || null,
      unit: data.unit || 'kg',
      deliveryLocation: data.deliveryLocation || null,
      targetPrice: data.targetPrice || null,
      message: data.message,
      status: 'SENT',
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  const [firstMsg] = await db
    .insert(enquiryMessages)
    .values({
      id: `EMSG_${crypto.randomUUID().slice(0, 12)}`,
      enquiryId: created.id,
      senderId: data.buyerId,
      senderRole: 'BUYER',
      message: data.message,
      createdAt: now,
    })
    .returning();

  return { enquiry: created, messages: [firstMsg] };
};

/**
 * Find existing enquiry thread for a Buyer + Seller + Product combination (product-wise chat)
 */
export const findExistingThread = async ({ buyerId, sellerId, productId }) => {
  if (!buyerId || !sellerId) return null;
  const conditions = [
    eq(enquiries.buyerId, buyerId),
    eq(enquiries.sellerId, sellerId),
  ];
  if (productId) {
    conditions.push(eq(enquiries.productId, productId));
  }
  const [row] = await db
    .select()
    .from(enquiries)
    .where(and(...conditions))
    .orderBy(desc(enquiries.updatedAt))
    .limit(1);
  return row || null;
};

/**
 * Fetch all messages for a given enquiry ID
 */
export const findMessagesByEnquiryId = async (enquiryId) => {
  if (!enquiryId) return [];
  return db
    .select()
    .from(enquiryMessages)
    .where(eq(enquiryMessages.enquiryId, enquiryId))
    .orderBy(asc(enquiryMessages.createdAt));
};

/**
 * Find single enquiry by ID
 */
export const findById = async (enquiryId) => {
  if (!enquiryId) return null;
  const [row] = await db
    .select()
    .from(enquiries)
    .where(eq(enquiries.id, enquiryId))
    .limit(1);
  return row || null;
};

/**
 * Fetch enquiries for either Buyer or Seller with counterparty details and full message history
 * @param {object} params
 * @param {string} params.userId
 * @param {'BUYER' | 'SELLER'} params.role
 */
export const findByParticipant = async ({ userId, role }) => {
  const condition =
    role === 'SELLER' ? eq(enquiries.sellerId, userId) : eq(enquiries.buyerId, userId);

  const rows = await db
    .select({
      enquiry: enquiries,
      buyerName: users.name,
      buyerEmail: users.email,
      buyerMobile: users.mobile,
      buyerType: buyerProfiles.buyerType,
      buyerBusinessName: buyerProfiles.businessName,
      buyerDistrict: buyerProfiles.district,
      buyerCity: buyerProfiles.city,
    })
    .from(enquiries)
    .leftJoin(users, eq(enquiries.buyerId, users.id))
    .leftJoin(buyerProfiles, eq(enquiries.buyerId, buyerProfiles.userId))
    .where(condition)
    .orderBy(desc(enquiries.updatedAt));

  if (rows.length === 0) return [];

  const sellerIds = [...new Set(rows.map((r) => r.enquiry.sellerId).filter(Boolean))];
  const sellerRows =
    sellerIds.length > 0
      ? await db
          .select({
            userId: users.id,
            userName: users.name,
            businessName: sellerProfiles.businessName,
            sellerType: sellerProfiles.sellerType,
            district: sellerProfiles.district,
          })
          .from(users)
          .leftJoin(sellerProfiles, eq(users.id, sellerProfiles.userId))
          .where(inArray(users.id, sellerIds))
      : [];

  const sellerMap = new Map(
    sellerRows.map((s) => [
      s.userId,
      {
        sellerName: s.businessName?.trim() || s.userName?.trim() || 'Verified Seller',
        sellerType: s.sellerType || 'Seller',
        sellerDistrict: s.district || '',
      },
    ])
  );

  const enquiryIds = rows.map((r) => r.enquiry.id);
  const allMsgs = await db
    .select()
    .from(enquiryMessages)
    .where(inArray(enquiryMessages.enquiryId, enquiryIds))
    .orderBy(asc(enquiryMessages.createdAt));

  const msgMap = new Map();
  for (const m of allMsgs) {
    if (!msgMap.has(m.enquiryId)) msgMap.set(m.enquiryId, []);
    msgMap.get(m.enquiryId).push(m);
  }

  return rows.map((r) => {
    const e = r.enquiry;
    const sellerInfo = sellerMap.get(e.sellerId) || {
      sellerName: 'Verified Seller',
      sellerType: 'Seller',
      sellerDistrict: '',
    };
    const buyerDisplayName =
      r.buyerBusinessName?.trim() || r.buyerName?.trim() || 'Buyer';

    return {
      ...e,
      buyerName: buyerDisplayName,
      buyerType: r.buyerType || 'Buyer',
      buyerLocation: [r.buyerCity, r.buyerDistrict].filter(Boolean).join(', '),
      buyerEmail: r.buyerEmail || '',
      buyerMobile: r.buyerMobile || '',
      sellerName: sellerInfo.sellerName,
      sellerType: sellerInfo.sellerType,
      sellerDistrict: sellerInfo.sellerDistrict,
      reviewAllowed: Boolean(e.reviewAllowed),
      reviewAccessGranted: Boolean(e.reviewAllowed),
      canReview: Boolean(e.reviewAllowed),
      messages: msgMap.get(e.id) || [],
    };
  });
};

/**
 * Append a message to an existing enquiry thread and update enquiry status/timestamp
 */
export const appendMessage = async ({ enquiryId, senderId, senderRole, message, nextStatus, productId, productTitle, productCategory }) => {
  const now = new Date();
  const [msg] = await db
    .insert(enquiryMessages)
    .values({
      id: `EMSG_${crypto.randomUUID().slice(0, 12)}`,
      enquiryId,
      senderId,
      senderRole,
      message,
      createdAt: now,
    })
    .returning();

  const updateFields = { updatedAt: now };
  if (nextStatus) {
    updateFields.status = nextStatus;
  }
  if (productId) updateFields.productId = productId;
  if (productTitle) updateFields.productTitle = productTitle;
  if (productCategory) updateFields.productCategory = productCategory;

  const [updatedEnquiry] = await db
    .update(enquiries)
    .set(updateFields)
    .where(eq(enquiries.id, enquiryId))
    .returning();

  return { message: msg, enquiry: updatedEnquiry };
};

/**
 * Update enquiry status directly (e.g. SEEN, RESPONDED)
 */
export const updateStatus = async (enquiryId, status) => {
  const [updated] = await db
    .update(enquiries)
    .set({ status, updatedAt: new Date() })
    .where(eq(enquiries.id, enquiryId))
    .returning();
  return updated || null;
};

/**
 * Grant or revoke buyer review & photo upload access for an enquiry thread
 */
export const updateReviewAccess = async (enquiryId, allowReview) => {
  const now = new Date();
  const [updated] = await db
    .update(enquiries)
    .set({
      reviewAllowed: Boolean(allowReview),
      reviewAllowedAt: allowReview ? now : null,
      updatedAt: now,
    })
    .where(eq(enquiries.id, enquiryId))
    .returning();
  return updated || null;
};
