import { eq, and, or, desc, isNull, ne, sql } from 'drizzle-orm';
import { db } from '../config/db.js';
import { documents } from '../models/schema.js';

/**
 * Repository: Document Data Access Layer
 * Encapsulates all database operations on the 'documents' table.
 */

let sellerProfileColEnsured = false;
const ensureSellerProfileColumn = async () => {
  if (sellerProfileColEnsured) return;
  try {
    await db.execute(sql`
      ALTER TABLE public.documents
      ADD COLUMN IF NOT EXISTS seller_profile_id VARCHAR(64) REFERENCES public.seller_profiles(id) ON DELETE SET NULL;
    `);
    sellerProfileColEnsured = true;
  } catch {
    // ignore if already exists or insufficient DDL privileges
  }
};

/**
 * Insert a new document metadata record
 * @param {object} docData
 * @returns {Promise<object>}
 */
export const create = async (docData) => {
  await ensureSellerProfileColumn();
  const [newDoc] = await db
    .insert(documents)
    .values({
      ...docData,
      createdAt: docData.createdAt || new Date(),
    })
    .returning();
  return newDoc;
};

/**
 * Find document record by document ID (e.g. DOC_123456)
 * @param {string} id
 * @returns {Promise<object|null>}
 */
export const findById = async (id) => {
  await ensureSellerProfileColumn();
  const [doc] = await db
    .select()
    .from(documents)
    .where(eq(documents.id, id))
    .limit(1);
  return doc || null;
};

/**
 * Find document record strictly scoped to a specific userId (prevents cross-user access)
 * @param {string} id
 * @param {string} userId
 * @returns {Promise<object|null>}
 */
export const findByIdAndUserId = async (id, userId) => {
  await ensureSellerProfileColumn();
  const [doc] = await db
    .select()
    .from(documents)
    .where(and(eq(documents.id, id), eq(documents.userId, userId)))
    .limit(1);
  return doc || null;
};

/**
 * Find all documents uploaded by a specific user (newest first)
 * @param {string} userId
 * @returns {Promise<Array<object>>}
 */
export const findByUserId = async (userId) => {
  await ensureSellerProfileColumn();
  return db
    .select()
    .from(documents)
    .where(eq(documents.userId, userId))
    .orderBy(desc(documents.createdAt));
};

/**
 * Find all documents linked to a specific seller profile ID (newest first)
 * @param {string} sellerProfileId
 * @returns {Promise<Array<object>>}
 */
export const findBySellerProfileId = async (sellerProfileId) => {
  if (!sellerProfileId) return [];
  await ensureSellerProfileColumn();
  return db
    .select()
    .from(documents)
    .where(eq(documents.sellerProfileId, sellerProfileId))
    .orderBy(desc(documents.createdAt));
};

/**
 * Find all documents linked to either sellerProfileId or userId (newest first)
 * @param {string|null} sellerProfileId
 * @param {string|null} userId
 * @returns {Promise<Array<object>>}
 */
export const findBySellerProfileOrUserId = async (sellerProfileId, userId) => {
  await ensureSellerProfileColumn();
  if (sellerProfileId && userId) {
    return db
      .select()
      .from(documents)
      .where(or(eq(documents.sellerProfileId, sellerProfileId), eq(documents.userId, userId)))
      .orderBy(desc(documents.createdAt));
  }
  if (sellerProfileId) return findBySellerProfileId(sellerProfileId);
  if (userId) return findByUserId(userId);
  return [];
};

/**
 * Link all uploaded documents for a user to their seller_profiles row
 * @param {string} userId
 * @param {string} sellerProfileId
 * @returns {Promise<void>}
 */
export const linkToSellerProfile = async (userId, sellerProfileId) => {
  if (!userId || !sellerProfileId) return;
  await ensureSellerProfileColumn();
  await db
    .update(documents)
    .set({
      sellerProfileId,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(documents.userId, userId),
        or(isNull(documents.sellerProfileId), ne(documents.sellerProfileId, sellerProfileId))
      )
    );
};

/**
 * Find document record by storagePath (prevents cross-user folder collision)
 * @param {string} storagePath
 * @returns {Promise<object|null>}
 */
export const findByStoragePath = async (storagePath) => {
  await ensureSellerProfileColumn();
  const [doc] = await db
    .select()
    .from(documents)
    .where(eq(documents.storagePath, storagePath))
    .limit(1);
  return doc || null;
};

/**
 * Find document by user and document type (e.g. BANK_PASSBOOK, ID_PROOF)
 * @param {string} userId
 * @param {string} documentType
 * @returns {Promise<object|null>}
 */
export const findByUserAndType = async (userId, documentType) => {
  await ensureSellerProfileColumn();
  const [doc] = await db
    .select()
    .from(documents)
    .where(
      and(
        eq(documents.userId, userId),
        eq(documents.documentType, documentType)
      )
    )
    .limit(1);
  return doc || null;
};

