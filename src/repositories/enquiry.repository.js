import crypto from 'node:crypto';
import { eq, and, desc, asc, inArray, sql } from 'drizzle-orm';
import { db } from '../config/db.js';
import {
  enquiries,
  enquiryMessages,
  users,
  buyerProfiles,
  sellerProfiles,
} from '../models/schema.js';

let messageColumnsReadyPromise = null;
let presenceColumnReadyPromise = null;

const ONLINE_WINDOW_MS = 60 * 1000;

export const isOnlineNow = (ts) => {
  if (!ts) return false;
  const ms = new Date(ts).getTime();
  if (Number.isNaN(ms)) return false;
  return Date.now() - ms <= ONLINE_WINDOW_MS;
};

/**
 * Ensure last_seen_at column exists on users for DB-backed online presence
 */
export const ensurePresenceColumn = async () => {
  if (!presenceColumnReadyPromise) {
    presenceColumnReadyPromise = (async () => {
      await db.execute(sql`
        ALTER TABLE users
          ADD COLUMN IF NOT EXISTS last_seen_at timestamp
      `);
    })().catch((err) => {
      presenceColumnReadyPromise = null;
      throw err;
    });
  }
  return presenceColumnReadyPromise;
};

/**
 * Update a user's last_seen_at timestamp (or clear it to mark offline immediately)
 */
export const touchUserPresence = async (userId, { offline = false } = {}) => {
  if (!userId) return;
  await ensurePresenceColumn();
  await db
    .update(users)
    .set({ lastSeenAt: offline ? null : new Date() })
    .where(eq(users.id, userId));
};

/**
 * Ensure edit / delete / reaction columns exist on enquiry_messages
 */
export const ensureMessageColumns = async () => {
  if (!messageColumnsReadyPromise) {
    messageColumnsReadyPromise = (async () => {
      await db.execute(sql`
        ALTER TABLE enquiry_messages
          ADD COLUMN IF NOT EXISTS edited_at timestamp,
          ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false,
          ADD COLUMN IF NOT EXISTS deleted_at timestamp,
          ADD COLUMN IF NOT EXISTS reactions jsonb NOT NULL DEFAULT '{}'::jsonb
      `);
    })().catch((err) => {
      messageColumnsReadyPromise = null;
      throw err;
    });
  }
  return messageColumnsReadyPromise;
};

const normalizeMessageRow = (m) => {
  if (!m) return null;
  let reactionsObj = m.reactions;
  if (typeof reactionsObj === 'string') {
    try {
      reactionsObj = JSON.parse(reactionsObj);
    } catch {
      reactionsObj = {};
    }
  }
  if (!reactionsObj || typeof reactionsObj !== 'object' || Array.isArray(reactionsObj)) {
    reactionsObj = {};
  }
  return {
    ...m,
    editedAt: m.editedAt || null,
    isDeleted: Boolean(m.isDeleted),
    deletedAt: m.deletedAt || null,
    reactions: reactionsObj,
  };
};

/**
 * Create a new enquiry along with its initial message row
 */
export const createEnquiryWithMessage = async (data) => {
  await ensureMessageColumns();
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

  return { enquiry: created, messages: [normalizeMessageRow(firstMsg)] };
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
  await ensureMessageColumns();
  const rows = await db
    .select()
    .from(enquiryMessages)
    .where(eq(enquiryMessages.enquiryId, enquiryId))
    .orderBy(asc(enquiryMessages.createdAt));
  return rows.map(normalizeMessageRow);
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
  await Promise.all([ensureMessageColumns(), ensurePresenceColumn()]);
  const condition =
    role === 'SELLER' ? eq(enquiries.sellerId, userId) : eq(enquiries.buyerId, userId);

  const rows = await db
    .select({
      enquiry: enquiries,
      buyerName: users.name,
      buyerEmail: users.email,
      buyerMobile: users.mobile,
      buyerLastSeenAt: users.lastSeenAt,
      buyerType: buyerProfiles.buyerType,
      buyerBusinessName: buyerProfiles.businessName,
      buyerDistrict: buyerProfiles.district,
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
            userLastSeenAt: users.lastSeenAt,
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
        sellerLastSeenAt: s.userLastSeenAt || null,
        sellerOnline: isOnlineNow(s.userLastSeenAt),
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
    msgMap.get(m.enquiryId).push(normalizeMessageRow(m));
  }

  return rows.map((r) => {
    const e = r.enquiry;
    const sellerInfo = sellerMap.get(e.sellerId) || {
      sellerName: 'Verified Seller',
      sellerType: 'Seller',
      sellerDistrict: '',
      sellerLastSeenAt: null,
      sellerOnline: false,
    };
    const buyerDisplayName =
      r.buyerBusinessName?.trim() || r.buyerName?.trim() || 'Buyer';

    return {
      ...e,
      buyerName: buyerDisplayName,
      buyerType: r.buyerType || 'Buyer',
      buyerLocation: r.buyerDistrict || '',
      buyerEmail: r.buyerEmail || '',
      buyerMobile: r.buyerMobile || '',
      buyerLastSeenAt: r.buyerLastSeenAt || null,
      buyerOnline: isOnlineNow(r.buyerLastSeenAt),
      sellerName: sellerInfo.sellerName,
      sellerType: sellerInfo.sellerType,
      sellerDistrict: sellerInfo.sellerDistrict,
      sellerLastSeenAt: sellerInfo.sellerLastSeenAt,
      sellerOnline: sellerInfo.sellerOnline,
      reviewAllowed: Boolean(e.reviewAllowed),
      reviewAccessGranted: Boolean(e.reviewAllowed),
      canReview: Boolean(e.reviewAllowed),
      messages: msgMap.get(e.id) || [],
    };
  });
};

/**
 * Admin Audit: Fetch ALL buyer <-> seller enquiry threads with full chronological message history
 * Strictly intended for verifyAdmin-protected endpoints.
 */
export const findAllForAdmin = async () => {
  await ensureMessageColumns();

  const rows = await db
    .select({
      enquiry: enquiries,
      buyerName: users.name,
      buyerEmail: users.email,
      buyerBusinessName: buyerProfiles.businessName,
    })
    .from(enquiries)
    .leftJoin(users, eq(enquiries.buyerId, users.id))
    .leftJoin(buyerProfiles, eq(enquiries.buyerId, buyerProfiles.userId))
    .orderBy(desc(enquiries.updatedAt));

  if (rows.length === 0) return [];

  const sellerIds = [...new Set(rows.map((r) => r.enquiry.sellerId).filter(Boolean))];
  const sellerRows =
    sellerIds.length > 0
      ? await db
          .select({
            userId: users.id,
            userName: users.name,
            userEmail: users.email,
            businessName: sellerProfiles.businessName,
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
        sellerEmail: s.userEmail || '',
      },
    ])
  );

  const enquiryIds = rows.map((r) => r.enquiry.id);
  const allMsgs = await db
    .select({
      id: enquiryMessages.id,
      enquiryId: enquiryMessages.enquiryId,
      senderId: enquiryMessages.senderId,
      senderRole: enquiryMessages.senderRole,
      message: enquiryMessages.message,
      editedAt: enquiryMessages.editedAt,
      isDeleted: enquiryMessages.isDeleted,
      deletedAt: enquiryMessages.deletedAt,
      reactions: enquiryMessages.reactions,
      createdAt: enquiryMessages.createdAt,
      senderName: users.name,
    })
    .from(enquiryMessages)
    .leftJoin(users, eq(enquiryMessages.senderId, users.id))
    .where(inArray(enquiryMessages.enquiryId, enquiryIds))
    .orderBy(asc(enquiryMessages.createdAt));

  const msgMap = new Map();
  for (const m of allMsgs) {
    if (!msgMap.has(m.enquiryId)) msgMap.set(m.enquiryId, []);
    msgMap.get(m.enquiryId).push(normalizeMessageRow(m));
  }

  return rows.map((r) => {
    const e = r.enquiry;
    const sellerInfo = sellerMap.get(e.sellerId) || {
      sellerName: 'Verified Seller',
      sellerEmail: '',
    };
    const buyerDisplayName = r.buyerBusinessName?.trim() || r.buyerName?.trim() || 'Buyer';
    const messages = msgMap.get(e.id) || [];
    return {
      ...e,
      buyerName: buyerDisplayName,
      buyerEmail: r.buyerEmail || '',
      sellerName: sellerInfo.sellerName,
      sellerEmail: sellerInfo.sellerEmail,
      messageCount: messages.length,
      firstMessageAt: messages[0]?.createdAt || e.createdAt,
      lastMessageAt: messages[messages.length - 1]?.createdAt || e.updatedAt,
      messages,
    };
  });
};

/**
 * Append a message to an existing enquiry thread and update enquiry status/timestamp
 */
export const appendMessage = async ({ enquiryId, senderId, senderRole, message, nextStatus, productId, productTitle, productCategory }) => {
  await ensureMessageColumns();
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

  return { message: normalizeMessageRow(msg), enquiry: updatedEnquiry };
};

/**
 * Find single message by ID within an enquiry
 */
export const findMessageById = async (enquiryId, messageId) => {
  if (!enquiryId || !messageId) return null;
  await ensureMessageColumns();
  const [row] = await db
    .select()
    .from(enquiryMessages)
    .where(and(eq(enquiryMessages.id, messageId), eq(enquiryMessages.enquiryId, enquiryId)))
    .limit(1);
  return normalizeMessageRow(row);
};

/**
 * Check whether a message is the latest message in its enquiry thread
 */
const isLatestMessageInThread = async (enquiryId, messageId) => {
  const [latest] = await db
    .select({ id: enquiryMessages.id })
    .from(enquiryMessages)
    .where(eq(enquiryMessages.enquiryId, enquiryId))
    .orderBy(desc(enquiryMessages.createdAt))
    .limit(1);
  return Boolean(latest && latest.id === messageId);
};

/**
 * Edit an enquiry message text and stamp edited_at
 */
export const editMessage = async ({ enquiryId, messageId, message }) => {
  await ensureMessageColumns();
  const now = new Date();
  const [updated] = await db
    .update(enquiryMessages)
    .set({
      message,
      editedAt: now,
    })
    .where(and(eq(enquiryMessages.id, messageId), eq(enquiryMessages.enquiryId, enquiryId)))
    .returning();

  if (updated && (await isLatestMessageInThread(enquiryId, messageId))) {
    await db
      .update(enquiries)
      .set({ message })
      .where(eq(enquiries.id, enquiryId));
  }

  return normalizeMessageRow(updated);
};

/**
 * Soft-delete an enquiry message (clears message body & reactions, stamps deleted_at)
 */
export const softDeleteMessage = async ({ enquiryId, messageId }) => {
  await ensureMessageColumns();
  const now = new Date();
  const [updated] = await db
    .update(enquiryMessages)
    .set({
      message: '',
      isDeleted: true,
      deletedAt: now,
      reactions: sql`'{}'::jsonb`,
    })
    .where(and(eq(enquiryMessages.id, messageId), eq(enquiryMessages.enquiryId, enquiryId)))
    .returning();

  if (updated && (await isLatestMessageInThread(enquiryId, messageId))) {
    await db
      .update(enquiries)
      .set({ message: 'This message was deleted' })
      .where(eq(enquiries.id, enquiryId));
  }

  return normalizeMessageRow(updated);
};

/**
 * Persist updated reactions JSONB object on an enquiry message
 */
export const updateMessageReactions = async ({ enquiryId, messageId, reactions }) => {
  await ensureMessageColumns();
  const cleanReactions =
    reactions && typeof reactions === 'object' && !Array.isArray(reactions)
      ? reactions
      : {};
  const [updated] = await db
    .update(enquiryMessages)
    .set({
      reactions: sql`${JSON.stringify(cleanReactions)}::jsonb`,
    })
    .where(and(eq(enquiryMessages.id, messageId), eq(enquiryMessages.enquiryId, enquiryId)))
    .returning();

  return normalizeMessageRow(updated);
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
