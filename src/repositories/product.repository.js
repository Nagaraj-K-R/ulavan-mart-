import crypto from 'node:crypto';
import { eq, and, desc, ilike, or, inArray, sql } from 'drizzle-orm';
import { db, queryClient } from '../config/db.js';
import { products, productCategories, productReviews, enquiries, sellerProfiles, buyerProfiles, users } from '../models/schema.js';
import { signObjectUrlsDeep, normalizeCertsForStorage } from '../utils/storageSigner.js';

const CERTIFICATES_BUCKET = 'product_certificates';

/**
 * Repository: Product Data Access Layer
 * Encapsulates all database operations on 'products' and 'product_categories'.
 */

/**
 * Insert a new product record
 * @param {object} productData
 * @returns {Promise<object>}
 */
export const create = async (productData) => {
  const now = new Date();
  const normalizedData = {
    ...productData,
    ...(Array.isArray(productData?.certifications)
      ? { certifications: normalizeCertsForStorage(productData.certifications, CERTIFICATES_BUCKET) }
      : {}),
  };
  const [created] = await db
    .insert(products)
    .values({
      ...normalizedData,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return created;
};

/**
 * Find product by primary ID
 * @param {string} id
 * @returns {Promise<object|null>}
 */
export const findById = async (id) => {
  const [product] = await db
    .select()
    .from(products)
    .where(eq(products.id, id))
    .limit(1);
  return product || null;
};

/**
 * Find products for a specific seller with optional filters (search, category, status, availability)
 * @param {string} sellerId
 * @param {object} [filters]
 * @returns {Promise<Array<object>>}
 */
export const findBySeller = async (sellerId, filters = {}) => {
  const conditions = [eq(products.sellerId, sellerId)];

  if (filters.category && filters.category !== 'All' && filters.category !== 'All categories') {
    conditions.push(eq(products.category, filters.category));
  }

  if (filters.status && filters.status !== 'All' && filters.status !== 'All statuses') {
    conditions.push(eq(products.status, filters.status.toUpperCase()));
  }

  if (filters.search && filters.search.trim()) {
    const term = `%${filters.search.trim()}%`;
    conditions.push(
      or(
        ilike(products.name, term),
        ilike(products.productType, term),
        ilike(products.subcategory, term)
      )
    );
  }

  const query = db
    .select()
    .from(products)
    .where(and(...conditions))
    .orderBy(desc(products.createdAt));

  const results = await query;

  // Filter availability in-memory or from moq JSONB if specified
  const finalList = filters.availability && filters.availability !== 'All'
    ? results.filter((p) => {
        const avail = p.moq?.availability || '';
        return avail.toLowerCase() === filters.availability.toLowerCase();
      })
    : results;

  return signObjectUrlsDeep(finalList, CERTIFICATES_BUCKET, 3600);
};

/**
 * Update an existing product owned by the seller
 * @param {string} id
 * @param {string} sellerId
 * @param {object} updateData
 * @returns {Promise<object|null>}
 */
export const update = async (id, sellerId, updateData) => {
  const now = new Date();
  const [updated] = await db
    .update(products)
    .set({
      ...updateData,
      updatedAt: now,
    })
    .where(and(eq(products.id, id), eq(products.sellerId, sellerId)))
    .returning();
  return updated || null;
};

/**
 * Delete a product owned by the seller
 * @param {string} id
 * @param {string} sellerId
 * @returns {Promise<boolean>}
 */
export const deleteById = async (id, sellerId) => {
  const result = await db
    .delete(products)
    .where(and(eq(products.id, id), eq(products.sellerId, sellerId)))
    .returning();
  return result.length > 0;
};

/**
 * Update product status (e.g. Approved/Published by Admin, or Inactive by Seller)
 * @param {string} id
 * @param {object} statusData
 * @param {string} [sellerId] - Optional seller ownership check
 * @returns {Promise<object|null>}
 */
export const updateStatus = async (id, statusData = {}, sellerId = null) => {
  const now = new Date();
  const updatePayload = {
    status: statusData.status,
    updatedAt: now,
  };

  if (statusData.adminComments !== undefined) {
    updatePayload.adminComments = statusData.adminComments;
  }

  if (statusData.status === 'APPROVED' || statusData.status === 'PUBLISHED') {
    updatePayload.reviewedAt = now;
  }

  const conditions = [eq(products.id, id)];
  if (sellerId) {
    conditions.push(eq(products.sellerId, sellerId));
  }

  const [updated] = await db
    .update(products)
    .set(updatePayload)
    .where(and(...conditions))
    .returning();

  return updated || null;
};

const PUBLIC_VISIBLE_STATUSES = ['APPROVED', 'PUBLISHED'];

let viewsColEnsured = false;
const ensureProductViewsColumn = async () => {
  if (viewsColEnsured) return;
  try {
    await db.execute(sql`
      ALTER TABLE public.products
      ADD COLUMN IF NOT EXISTS views_count INTEGER DEFAULT 0 NOT NULL;
      CREATE TABLE IF NOT EXISTS public.product_views (
        id VARCHAR(64) PRIMARY KEY,
        product_id VARCHAR(64) NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
        viewer_key VARCHAR(128) NOT NULL,
        user_id VARCHAR(64) REFERENCES public.users(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_product_views_product_viewer
        ON public.product_views(product_id, viewer_key);
    `);
    viewsColEnsured = true;
  } catch {
    // ignore if already exists
  }
};

export const incrementProductViews = async (productId, viewer = {}) => {
  const cleanPid = String(productId || '').trim();
  if (!cleanPid) return { viewsCount: 0, counted: false };
  await ensureProductViewsColumn();

  const cleanUserId = String(viewer?.userId || '').trim() || null;
  let viewerKey = '';
  if (cleanUserId) {
    viewerKey = `user:${cleanUserId}`;
  } else {
    const rawIp = String(viewer?.ip || 'unknown').split(',')[0].trim();
    const rawUa = String(viewer?.userAgent || '').trim().slice(0, 120);
    const anonHash = crypto
      .createHash('sha256')
      .update(`${rawIp}|${rawUa}`)
      .digest('hex')
      .slice(0, 32);
    viewerKey = `anon:${anonHash}`;
  }

  try {
    const viewRowId = `pv_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const rows = await queryClient`
      WITH inserted AS (
        INSERT INTO public.product_views (id, product_id, viewer_key, user_id)
        VALUES (${viewRowId}, ${cleanPid}, ${viewerKey}, ${cleanUserId})
        ON CONFLICT (product_id, viewer_key) DO NOTHING
        RETURNING product_id
      ),
      bumped AS (
        UPDATE public.products
        SET views_count = COALESCE(views_count, 0) + 1
        WHERE id IN (SELECT product_id FROM inserted)
        RETURNING views_count
      )
      SELECT
        COALESCE(
          (SELECT views_count FROM bumped),
          (SELECT views_count FROM public.products WHERE id = ${cleanPid}),
          0
        ) AS views_count,
        EXISTS(SELECT 1 FROM inserted) AS counted
    `;
    const first = rows?.[0];
    return {
      viewsCount: Number(first?.views_count || 0),
      counted: Boolean(first?.counted),
    };
  } catch {
    return { viewsCount: 0, counted: false };
  }
};

const mapPublicProductRow = (row, { includeSellerContact = false } = {}) => {
  const p = row.product || row;
  const sellerDisplayName =
    row.sellerBusinessName?.trim() || row.sellerUserName?.trim() || 'Verified Seller';
  const isSellerVerified = Boolean(row.sellerIsVerified || row.sellerOnboarded || row.sellerPaid);
  const mapped = {
    ...p,
    sellerId: p.sellerId,
    sellerName: sellerDisplayName,
    sellerType: row.sellerType || 'Seller',
    sellerDistrict: row.sellerDistrict || p.originLocation?.placeOfOrigin || '',
    sellerVillage: row.sellerVillage || '',
    sellerVerified: isSellerVerified,
  };
  if (includeSellerContact && isSellerVerified) {
    mapped.sellerEmail = row.sellerEmail || '';
    mapped.sellerMobile = row.sellerMobile || '';
    mapped.sellerPhone = row.sellerMobile || '';
  }
  return mapped;
};

/**
 * Public Marketplace Listing: Fetch Seller-submitted & Approved/Published products joined with Seller info
 * @param {object} [filters]
 * @returns {Promise<Array<object>>}
 */
export const findPublicApproved = async (filters = {}) => {
  await ensureProductViewsColumn();
  const conditions = [
    inArray(products.status, PUBLIC_VISIBLE_STATUSES)
  ];

  if (filters.category && filters.category !== 'All' && filters.category !== 'All categories') {
    conditions.push(eq(products.category, filters.category));
  }

  if (filters.subcategory && filters.subcategory !== 'All') {
    conditions.push(eq(products.subcategory, filters.subcategory));
  }

  if (filters.search && filters.search.trim()) {
    const term = `%${filters.search.trim()}%`;
    conditions.push(
      or(
        ilike(products.name, term),
        ilike(products.productType, term),
        ilike(products.subcategory, term),
        ilike(products.category, term)
      )
    );
  }

  const rows = await db
    .select({
      product: products,
      sellerBusinessName: sellerProfiles.businessName,
      sellerType: sellerProfiles.sellerType,
      sellerDistrict: sellerProfiles.district,
      sellerUserName: users.name,
      sellerEmail: users.email,
      sellerMobile: users.mobile,
      sellerIsVerified: users.isVerified,
      sellerOnboarded: users.sellerOnboarded,
      sellerPaid: users.sellerPaid,
    })
    .from(products)
    .leftJoin(sellerProfiles, eq(products.sellerId, sellerProfiles.userId))
    .leftJoin(users, eq(products.sellerId, users.id))
    .where(and(...conditions))
    .orderBy(desc(products.createdAt));

  let mapped = rows.map(mapPublicProductRow);

  // Attach live review ratings & counts from product_reviews
  if (mapped.length > 0) {
    try {
      await ensureProductReviewsTable();
      const prodIds = mapped.map((p) => p.id);
      const revRows = await db
        .select({
          productId: productReviews.productId,
          rating: productReviews.rating,
        })
        .from(productReviews)
        .where(inArray(productReviews.productId, prodIds));

      const statsMap = new Map();
      for (const r of revRows) {
        const cur = statsMap.get(r.productId) || { sum: 0, count: 0 };
        cur.sum += Number(r.rating || 0);
        cur.count += 1;
        statsMap.set(r.productId, cur);
      }
      mapped = mapped.map((p) => {
        const st = statsMap.get(p.id);
        return {
          ...p,
          averageRating: st && st.count > 0 ? Number((st.sum / st.count).toFixed(1)) : 0,
          reviewCount: st ? st.count : 0,
        };
      });
    } catch {
      mapped = mapped.map((p) => ({ ...p, averageRating: 0, reviewCount: 0 }));
    }
  }

  if (filters.location && !['All', 'All Locations', 'All India'].includes(filters.location)) {
    const locTerm = String(filters.location).trim().toLowerCase();
    mapped = mapped.filter((p) => {
      const candidates = [
        p.sellerDistrict,
        p.sellerVillage,
        p.originLocation?.placeOfOrigin,
        p.originLocation?.productionLocation,
      ]
        .filter(Boolean)
        .map((v) => String(v).toLowerCase());
      return candidates.some((c) => c.includes(locTerm));
    });
  }

  if (filters.availability && filters.availability !== 'All') {
    mapped = mapped.filter((p) => {
      const avail = p.moq?.availability || '';
      return avail.toLowerCase() === filters.availability.toLowerCase();
    });
  }

  return signObjectUrlsDeep(mapped, CERTIFICATES_BUCKET, 3600);
};

/**
 * Fetch a single Public Marketplace product joined with Seller info
 * @param {string} productId
 * @returns {Promise<object|null>}
 */
export const findPublicById = async (productId, { includeSellerContact = false } = {}) => {
  if (!productId) return null;
  await ensureProductViewsColumn();
  const rows = await db
    .select({
      product: products,
      sellerBusinessName: sellerProfiles.businessName,
      sellerType: sellerProfiles.sellerType,
      sellerDistrict: sellerProfiles.district,
      sellerUserName: users.name,
      sellerEmail: users.email,
      sellerMobile: users.mobile,
      sellerIsVerified: users.isVerified,
      sellerOnboarded: users.sellerOnboarded,
      sellerPaid: users.sellerPaid,
    })
    .from(products)
    .leftJoin(sellerProfiles, eq(products.sellerId, sellerProfiles.userId))
    .leftJoin(users, eq(products.sellerId, users.id))
    .where(
      and(
        eq(products.id, productId),
        inArray(products.status, PUBLIC_VISIBLE_STATUSES)
      )
    )
    .limit(1);

  return rows[0]
    ? signObjectUrlsDeep(mapPublicProductRow(rows[0], { includeSellerContact }), CERTIFICATES_BUCKET, 3600)
    : null;
};

/**
 * Admin Listing: Fetch ALL seller products across all statuses joined with Seller info
 */
export const findAllForAdmin = async (filters = {}) => {
  const conditions = [];
  if (filters.status && filters.status !== 'All') {
    conditions.push(eq(products.status, String(filters.status).toUpperCase()));
  }
  const query = db
    .select({
      product: products,
      sellerBusinessName: sellerProfiles.businessName,
      sellerType: sellerProfiles.sellerType,
      sellerDistrict: sellerProfiles.district,
      sellerUserName: users.name,
      sellerEmail: users.email,
      sellerMobile: users.mobile,
      sellerOnboarded: users.sellerOnboarded,
    })
    .from(products)
    .leftJoin(sellerProfiles, eq(products.sellerId, sellerProfiles.userId))
    .leftJoin(users, eq(products.sellerId, users.id));

  const rows = conditions.length > 0
    ? await query.where(and(...conditions)).orderBy(desc(products.createdAt))
    : await query.orderBy(desc(products.createdAt));

  const mappedAdmin = rows.map((row) => ({
    ...mapPublicProductRow(row),
    sellerEmail: row.sellerEmail || '',
    sellerMobile: row.sellerMobile || '',
  }));
  return signObjectUrlsDeep(mappedAdmin, CERTIFICATES_BUCKET, 3600);
};

/**
 * Fetch all active product categories from DB
 * @returns {Promise<Array<object>>}
 */
export const getActiveCategories = async () => {
  return db
    .select({
      id: productCategories.id,
      name: productCategories.name,
      description: productCategories.description,
    })
    .from(productCategories)
    .where(eq(productCategories.isActive, true))
    .orderBy(productCategories.name);
};

let reviewsTableEnsured = false;
const ensureProductReviewsTable = async () => {
  if (reviewsTableEnsured) return;
  await queryClient.unsafe(`
    CREATE TABLE IF NOT EXISTS public.product_reviews (
      id VARCHAR(64) PRIMARY KEY,
      product_id VARCHAR(64) NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
      seller_id VARCHAR(64) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
      buyer_id VARCHAR(64) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
      buyer_name VARCHAR(150) NOT NULL,
      buyer_location VARCHAR(150),
      rating INTEGER NOT NULL,
      comment TEXT NOT NULL,
      images JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
    );
    ALTER TABLE public.product_reviews
    ADD COLUMN IF NOT EXISTS images JSONB NOT NULL DEFAULT '[]'::jsonb;
  `);
  reviewsTableEnsured = true;
};

export const hasBuyerReviewAccess = async (productId, buyerId) => {
  if (!productId || !buyerId) return false;
  const prod = await findById(productId);
  if (prod?.sellerId && String(prod.sellerId) === String(buyerId)) {
    return false;
  }
  const matchCondition = prod?.sellerId
    ? or(eq(enquiries.productId, productId), eq(enquiries.sellerId, prod.sellerId))
    : eq(enquiries.productId, productId);
  const rows = await db
    .select({ id: enquiries.id })
    .from(enquiries)
    .where(
      and(
        eq(enquiries.buyerId, buyerId),
        matchCondition
      )
    )
    .limit(1);
  return Boolean(rows[0]);
};

/**
 * Fetch all reviews + rating summary for a product
 */
export const getProductReviews = async (productId, viewerUserId = null) => {
  await ensureProductReviewsTable();
  const [rows, canReview] = await Promise.all([
    db
      .select()
      .from(productReviews)
      .where(eq(productReviews.productId, productId))
      .orderBy(desc(productReviews.updatedAt)),
    viewerUserId ? hasBuyerReviewAccess(productId, viewerUserId) : Promise.resolve(false),
  ]);

  const totalCount = rows.length;
  const sum = rows.reduce((acc, r) => acc + Number(r.rating || 0), 0);
  const averageRating = totalCount > 0 ? Number((sum / totalCount).toFixed(1)) : 0;

  const distribution = [5, 4, 3, 2, 1].map((star) => {
    const count = rows.filter((r) => Number(r.rating) === star).length;
    const percent = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
    return { star, count, percent };
  });

  return {
    averageRating,
    totalCount,
    distribution,
    reviews: rows,
    canReview: Boolean(canReview),
    reviewAllowed: Boolean(canReview),
    reviewAccessGranted: Boolean(canReview),
  };
};

/**
 * Insert a verified Buyer's review (with optional photos) for a product
 */
export const upsertProductReview = async ({ productId, buyerId, rating, comment, images = [] }) => {
  await ensureProductReviewsTable();

  const product = await findById(productId);
  if (!product) {
    const err = new Error('Product not found.');
    err.statusCode = 404;
    throw err;
  }

  if (String(product.sellerId) === String(buyerId)) {
    const err = new Error('You cannot post a review on your own product listing.');
    err.statusCode = 403;
    err.code = 'SELF_REVIEW_NOT_ALLOWED';
    throw err;
  }

  const allowed = await hasBuyerReviewAccess(productId, buyerId);
  if (!allowed) {
    const err = new Error('Review access is locked. Only buyers confirmed by the seller in Enquiries chat can post a review.');
    err.statusCode = 403;
    err.code = 'REVIEW_ACCESS_REQUIRED';
    throw err;
  }

  const [buyerUser] = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.id, buyerId))
    .limit(1);

  const [buyerProf] = await db
    .select({ businessName: buyerProfiles.businessName, district: buyerProfiles.district })
    .from(buyerProfiles)
    .where(eq(buyerProfiles.userId, buyerId))
    .limit(1);

  const buyerName = buyerProf?.businessName?.trim() || buyerUser?.name?.trim() || 'Verified Buyer';
  const buyerLocation = buyerProf?.district || 'India';
  const cleanRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
  const cleanComment = String(comment || '').trim();
  const now = new Date();

  const cleanImages = Array.isArray(images)
    ? images.map((u) => String(u || '').trim()).filter(Boolean).slice(0, 4)
    : [];

  await db.insert(productReviews).values({
    id: `REV_${Date.now()}_${crypto.randomInt(1000, 9999)}`,
    productId,
    sellerId: product.sellerId,
    buyerId,
    buyerName,
    buyerLocation,
    rating: cleanRating,
    comment: cleanComment,
    images: cleanImages,
    createdAt: now,
    updatedAt: now,
  });

  return getProductReviews(productId, buyerId);
};
