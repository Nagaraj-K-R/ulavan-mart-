import crypto from 'crypto';
import { eq, desc, inArray, sql } from 'drizzle-orm';
import { db } from '../config/db.js';
import { categoryRequests } from '../models/schema.js';

const getRequestRole = (row) =>
  String(row?.businessContext?.role || '').trim().toUpperCase() === 'BUYER'
    ? 'BUYER'
    : 'SELLER';

const isCategoryUnlockRow = (row) =>
  String(row?.businessContext?.flow || '').trim().toUpperCase() === 'CATEGORY_UNLOCK';

const matchesRoleFilter = (row, role) => {
  if (!role) return true;
  const target = String(role).trim().toUpperCase() === 'BUYER' ? 'BUYER' : 'SELLER';
  return getRequestRole(row) === target;
};

/**
 * Create or update a seller's or buyer's PENDING "Other" category request.
 * Scoped strictly by role (BUYER vs SELLER) so dual-role accounts never overwrite each other.
 */
export const upsertPendingRequest = async ({
  userId,
  sellerProfileId = null,
  applicationId = null,
  requestedName,
  description = '',
  businessContext = {},
}) => {
  const incomingRole =
    String(businessContext?.role || '').trim().toUpperCase() === 'BUYER'
      ? 'BUYER'
      : 'SELLER';

  const existing = await db
    .select()
    .from(categoryRequests)
    .where(eq(categoryRequests.userId, userId))
    .orderBy(desc(categoryRequests.createdAt));

  const pendingRow = existing.find(
    (row) =>
      String(row.status || '').toUpperCase() === 'PENDING' &&
      !isCategoryUnlockRow(row) &&
      getRequestRole(row) === incomingRole
  );
  const now = new Date();

  const normalizedContext = {
    ...(businessContext || {}),
    role: incomingRole,
  };

  if (pendingRow) {
    const [updated] = await db
      .update(categoryRequests)
      .set({
        sellerProfileId: sellerProfileId || pendingRow.sellerProfileId,
        applicationId: applicationId || pendingRow.applicationId,
        requestedName: String(requestedName || '').trim(),
        description: String(description || '').trim(),
        businessContext: normalizedContext,
        updatedAt: now,
      })
      .where(eq(categoryRequests.id, pendingRow.id))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(categoryRequests)
    .values({
      id: `catreq_${crypto.randomBytes(8).toString('hex')}`,
      userId,
      sellerProfileId,
      applicationId,
      requestedName: String(requestedName || '').trim(),
      description: String(description || '').trim(),
      businessContext: normalizedContext,
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  return created;
};

/**
 * Find the most recent non-unlock category request for a specific user (optionally scoped by role).
 */
export const findLatestByUserId = async (userId, role = null) => {
  const rows = await db
    .select()
    .from(categoryRequests)
    .where(eq(categoryRequests.userId, userId))
    .orderBy(desc(categoryRequests.createdAt));
  return rows.find((row) => !isCategoryUnlockRow(row) && matchesRoleFilter(row, role)) || null;
};

/**
 * Find the most recent SELLER category request for a specific user (excluding BUYER & unlock requests).
 */
export const findLatestSellerByUserId = async (userId) => {
  return findLatestByUserId(userId, 'SELLER');
};

/**
 * Find the most recent BUYER category request for a specific user (excluding SELLER & unlock requests).
 */
export const findLatestBuyerByUserId = async (userId) => {
  return findLatestByUserId(userId, 'BUYER');
};

/**
 * Find a category request by its primary ID.
 */
export const findById = async (id) => {
  const [row] = await db
    .select()
    .from(categoryRequests)
    .where(eq(categoryRequests.id, id));
  return row || null;
};

/**
 * Fetch the latest category request per userId for a batch of users (optionally scoped by role).
 */
export const findLatestByUserIds = async (userIds = [], role = null) => {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueIds.length === 0) return {};

  const rows = await db
    .select()
    .from(categoryRequests)
    .where(inArray(categoryRequests.userId, uniqueIds))
    .orderBy(desc(categoryRequests.createdAt));

  const latestMap = {};
  for (const row of rows) {
    if (isCategoryUnlockRow(row)) continue;
    if (!matchesRoleFilter(row, role)) continue;
    if (!latestMap[row.userId]) {
      latestMap[row.userId] = row;
    }
  }
  return latestMap;
};

/**
 * Create a dedicated Seller Category Unlock request row (flow: CATEGORY_UNLOCK).
 */
export const createUnlockRequest = async ({
  userId,
  sellerProfileId = null,
  requestedName,
  description = '',
  status = 'PENDING',
  resolvedCategoryId = null,
  resolvedCategoryName = null,
  businessContext = {},
}) => {
  const now = new Date();
  const [created] = await db
    .insert(categoryRequests)
    .values({
      id: `catreq_${crypto.randomBytes(8).toString('hex')}`,
      userId,
      sellerProfileId,
      applicationId: null,
      requestedName: String(requestedName || '').trim(),
      description: String(description || '').trim(),
      resolvedCategoryId,
      resolvedCategoryName,
      businessContext: {
        role: 'SELLER',
        flow: 'CATEGORY_UNLOCK',
        ...(businessContext || {}),
      },
      status,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return created;
};

/**
 * Fetch all Seller Category Unlock requests for a single userId.
 */
export const findUnlockRequestsByUserId = async (userId) => {
  const rows = await db
    .select()
    .from(categoryRequests)
    .where(eq(categoryRequests.userId, userId))
    .orderBy(desc(categoryRequests.updatedAt));
  return rows.filter(
    (row) =>
      String(row.businessContext?.flow || '').toUpperCase() === 'CATEGORY_UNLOCK' &&
      String(row.businessContext?.role || '').toUpperCase() !== 'BUYER'
  );
};

/**
 * Fetch all Seller Category Unlock requests grouped by userId (for Admin sellers table/dossier).
 */
export const findUnlockRequestsByUserIds = async (userIds = []) => {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueIds.length === 0) return {};

  const rows = await db
    .select()
    .from(categoryRequests)
    .where(inArray(categoryRequests.userId, uniqueIds))
    .orderBy(desc(categoryRequests.updatedAt));

  const map = {};
  for (const row of rows) {
    if (String(row.businessContext?.flow || '').toUpperCase() !== 'CATEGORY_UNLOCK') continue;
    if (String(row.businessContext?.role || '').toUpperCase() === 'BUYER') continue;
    if (!map[row.userId]) map[row.userId] = [];
    map[row.userId].push(row);
  }
  return map;
};

/**
 * Update a category request's stage, context, and optional status/resolution fields.
 */
export const updateRequestStateById = async (id, updates = {}) => {
  await ensureResolvedCategoryFkDropped();
  const now = new Date();
  const patch = { updatedAt: now };
  if (updates.status !== undefined) patch.status = updates.status;
  if (updates.resolvedCategoryId !== undefined) patch.resolvedCategoryId = updates.resolvedCategoryId;
  if (updates.resolvedCategoryName !== undefined) patch.resolvedCategoryName = updates.resolvedCategoryName;
  if (updates.resolvedSubcategoryName !== undefined) patch.resolvedSubcategoryName = updates.resolvedSubcategoryName;
  if (updates.adminNotes !== undefined) patch.adminNotes = updates.adminNotes;
  if (updates.resolvedBy !== undefined) patch.resolvedBy = updates.resolvedBy;
  if (updates.resolvedAt !== undefined) patch.resolvedAt = updates.resolvedAt;
  if (updates.businessContext !== undefined) patch.businessContext = updates.businessContext;

  const [updated] = await db
    .update(categoryRequests)
    .set(patch)
    .where(eq(categoryRequests.id, id))
    .returning();
  return updated || null;
};

/**
 * Resolve a category request (MAPPED_EXISTING, APPROVED_NEW, or REJECTED).
 */
let resolvedCatFkDropped = false;
const ensureResolvedCategoryFkDropped = async () => {
  if (resolvedCatFkDropped) return;
  try {
    await db.execute(sql`
      ALTER TABLE public.category_requests
      DROP CONSTRAINT IF EXISTS category_requests_resolved_category_id_fkey;
    `);
    resolvedCatFkDropped = true;
  } catch {
    // ignore
  }
};

export const resolveById = async (
  id,
  {
    status,
    resolvedCategoryId = null,
    resolvedCategoryName = null,
    resolvedSubcategoryName = null,
    adminNotes = null,
    resolvedBy = 'admin',
  }
) => {
  await ensureResolvedCategoryFkDropped();
  const now = new Date();
  const [updated] = await db
    .update(categoryRequests)
    .set({
      status,
      resolvedCategoryId,
      resolvedCategoryName,
      resolvedSubcategoryName,
      adminNotes,
      resolvedBy,
      resolvedAt: now,
      updatedAt: now,
    })
    .where(eq(categoryRequests.id, id))
    .returning();
  return updated || null;
};
