import { eq, asc, and, or, sql } from 'drizzle-orm';
import { db } from '../config/db.js';
import {
  productCategories,
  buyerCategories,
  membershipPlans,
  products,
  sellerCategoryAccess,
  buyerProfiles,
} from '../models/schema.js';

export const isBuyerRole = (role = 'seller') => String(role || 'seller').trim().toLowerCase() === 'buyer';

const resolveCategoryTable = (role = 'seller') =>
  isBuyerRole(role) ? buyerCategories : productCategories;

let buyerHomeColEnsured = false;
const ensureBuyerHomeColumn = async () => {
  if (buyerHomeColEnsured) return;
  try {
    await db.execute(sql`
      ALTER TABLE public.product_categories
      ADD COLUMN IF NOT EXISTS show_on_buyer_home BOOLEAN DEFAULT FALSE NOT NULL;
      ALTER TABLE public.product_categories
      ADD COLUMN IF NOT EXISTS image_url TEXT DEFAULT '' NOT NULL;
    `);
    buyerHomeColEnsured = true;
  } catch {
    // ignore if already exists or insufficient DDL privileges
  }
};

let buyerMaxKgColEnsured = false;
const ensureBuyerMaxKgColumn = async () => {
  if (buyerMaxKgColEnsured) return;
  try {
    await db.execute(sql`
      ALTER TABLE public.buyer_categories
      ADD COLUMN IF NOT EXISTS max_kg INTEGER;
    `);
    buyerMaxKgColEnsured = true;
  } catch {
    // ignore if already exists
  }
};

let catCleanupDone = false;
const ensureCategoryDeduplicationAndIndexes = async () => {
  if (catCleanupDone) return;
  catCleanupDone = true;
  try {
    // 1. Deduplicate buyer_categories by LOWER(TRIM(code)) and LOWER(TRIM(name)), keeping seeded/rich row
    const bRows = await db.select().from(buyerCategories);
    const keepByCode = new Map();
    const sortedBuyer = [...bRows].sort((a, b) => {
      const aSeed = /_\d{3}$/.test(a.id) ? 1 : 0;
      const bSeed = /_\d{3}$/.test(b.id) ? 1 : 0;
      if (aSeed !== bSeed) return aSeed - bSeed;
      const aDesc = a.description ? 0 : 1;
      const bDesc = b.description ? 0 : 1;
      return aDesc - bDesc;
    });
    for (const row of sortedBuyer) {
      const cKey = String(row.code || '').trim().toLowerCase();
      const nKey = String(row.name || '').trim().toLowerCase();
      const dupTarget = (cKey && keepByCode.get(`c:${cKey}`)) || (nKey && keepByCode.get(`n:${nKey}`));
      if (dupTarget && dupTarget.id !== row.id) {
        await db
          .update(buyerProfiles)
          .set({ buyerCategoryId: dupTarget.id })
          .where(eq(buyerProfiles.buyerCategoryId, row.id));
        await db.delete(buyerCategories).where(eq(buyerCategories.id, row.id));
      } else {
        if (cKey) keepByCode.set(`c:${cKey}`, row);
        if (nKey) keepByCode.set(`n:${nKey}`, row);
      }
    }

    // 2. Deduplicate product_categories by LOWER(TRIM(code)) and LOWER(TRIM(name))
    const pRows = await db.select().from(productCategories);
    const keepProdByCode = new Map();
    const sortedProd = [...pRows].sort((a, b) => {
      const aSeed = /_\d{3}$/.test(a.id) ? 1 : 0;
      const bSeed = /_\d{3}$/.test(b.id) ? 1 : 0;
      return aSeed - bSeed;
    });
    for (const row of sortedProd) {
      const cKey = String(row.code || '').trim().toLowerCase();
      const nKey = String(row.name || '').trim().toLowerCase();
      const dupTarget = (cKey && keepProdByCode.get(`c:${cKey}`)) || (nKey && keepProdByCode.get(`n:${nKey}`));
      if (dupTarget && dupTarget.id !== row.id) {
        await db
          .update(products)
          .set({ categoryId: dupTarget.id })
          .where(eq(products.categoryId, row.id));
        await db.delete(sellerCategoryAccess).where(eq(sellerCategoryAccess.categoryId, row.id));
        await db.delete(productCategories).where(eq(productCategories.id, row.id));
      } else {
        if (cKey) keepProdByCode.set(`c:${cKey}`, row);
        if (nKey) keepProdByCode.set(`n:${nKey}`, row);
      }
    }

    // 3. Normalize code to UPPER(TRIM(code)) and add case-insensitive unique indexes
    await db.execute(sql`
      DROP INDEX IF EXISTS uq_buyer_categories_code_ci;
      ALTER TABLE public.buyer_categories DROP COLUMN IF EXISTS code;
      UPDATE public.product_categories SET code = UPPER(TRIM(code)) WHERE code IS NOT NULL AND code <> UPPER(TRIM(code));
      CREATE UNIQUE INDEX IF NOT EXISTS uq_buyer_categories_name_ci ON public.buyer_categories (LOWER(TRIM(name)));
      CREATE UNIQUE INDEX IF NOT EXISTS uq_product_categories_name_ci ON public.product_categories (LOWER(TRIM(name)));
      CREATE UNIQUE INDEX IF NOT EXISTS uq_product_categories_code_ci ON public.product_categories (LOWER(TRIM(code))) WHERE code IS NOT NULL;
    `);
  } catch {
    // ignore if index creation not permitted
  }
};

const buildPlanJoinSelect = (table, includeTimestamps = false) => ({
  id: table.id,
  ...(table === productCategories ? { code: productCategories.code } : {}),
  name: table.name,
  description: table.description,
  planId: table.planId,
  subcategories: table.subcategories,
  requiredDocuments: table.requiredDocuments,
  ...(table === productCategories
    ? {
        formSchema: productCategories.formSchema,
        imageUrl: productCategories.imageUrl,
        showOnBuyerHome: productCategories.showOnBuyerHome,
      }
    : {}),
  onboardingSchema: table.onboardingSchema,
  ...(table === buyerCategories
    ? {
        requiresBusinessName: buyerCategories.requiresBusinessName,
        maxKg: buyerCategories.maxKg,
      }
    : {}),
  sortOrder: table.sortOrder,
  isActive: table.isActive,
  ...(includeTimestamps
    ? {
        createdAt: table.createdAt,
        updatedAt: table.updatedAt,
      }
    : {}),
  planName: membershipPlans.name,
  priceInPaise: membershipPlans.priceInPaise,
  currency: membershipPlans.currency,
  ...(includeTimestamps ? {} : { durationDays: membershipPlans.durationDays }),
});

/**
 * Fetch all active categories with their linked membership plan (for Onboarding, Add Product & Buyer Discovery)
 */
export const findAllActiveWithPlans = async (role = 'seller') => {
  if (!isBuyerRole(role)) await ensureBuyerHomeColumn();
  else await ensureBuyerMaxKgColumn();
  await ensureCategoryDeduplicationAndIndexes();
  const table = resolveCategoryTable(role);
  return await db
    .select(buildPlanJoinSelect(table, false))
    .from(table)
    .leftJoin(membershipPlans, eq(table.planId, membershipPlans.id))
    .where(eq(table.isActive, true))
    .orderBy(asc(table.sortOrder), asc(table.name));
};

/**
 * Fetch all categories including inactive ones (for Admin Portal)
 */
export const findAllWithPlans = async (role = 'seller') => {
  if (!isBuyerRole(role)) await ensureBuyerHomeColumn();
  else await ensureBuyerMaxKgColumn();
  await ensureCategoryDeduplicationAndIndexes();
  const table = resolveCategoryTable(role);
  return await db
    .select(buildPlanJoinSelect(table, true))
    .from(table)
    .leftJoin(membershipPlans, eq(table.planId, membershipPlans.id))
    .orderBy(asc(table.sortOrder), asc(table.name));
};

/**
 * Find a single category by ID
 */
export const findById = async (id, role = 'seller') => {
  const table = resolveCategoryTable(role);
  const rows = await db
    .select()
    .from(table)
    .where(eq(table.id, id))
    .limit(1);
  return rows[0] || null;
};

/**
 * Find a buyer category by id, code, or name (case-insensitive)
 */
export const findBuyerByIdentifier = async (identifier) => {
  const raw = String(identifier || '').trim();
  if (!raw) return null;
  const rows = await db
    .select()
    .from(buyerCategories)
    .where(
      or(
        eq(buyerCategories.id, raw),
        eq(sql`LOWER(${buyerCategories.name})`, raw.toLowerCase())
      )
    )
    .limit(1);
  return rows[0] || null;
};

/**
 * Case-insensitive duplicate check on category name or code
 */
export const findDuplicateCategory = async ({ name, code, excludeId = null, role = 'seller' }) => {
  const table = resolveCategoryTable(role);
  const cleanName = String(name || '').trim().toLowerCase();
  const cleanCode = String(code || '').trim().toLowerCase();
  const conditions = [];
  if (cleanName) conditions.push(eq(sql`LOWER(TRIM(${table.name}))`, cleanName));
  if (cleanCode && !isBuyerRole(role)) conditions.push(eq(sql`LOWER(TRIM(${table.code}))`, cleanCode));
  if (conditions.length === 0) return null;

  const whereClause = excludeId
    ? and(or(...conditions), sql`${table.id} <> ${excludeId}`)
    : or(...conditions);

  const rows = await db
    .select()
    .from(table)
    .where(whereClause)
    .limit(1);
  return rows[0] || null;
};

/**
 * Create a new Admin-defined category
 */
export const createCategory = async (data, role = 'seller') => {
  if (isBuyerRole(role)) await ensureBuyerMaxKgColumn();
  const table = resolveCategoryTable(role);
  const rows = await db
    .insert(table)
    .values(data)
    .returning();
  return rows[0];
};

/**
 * Update an existing category (name, subcategories, required_documents, form_schema, plan_id, etc.)
 */
export const updateCategory = async (id, data, role = 'seller') => {
  if (isBuyerRole(role)) await ensureBuyerMaxKgColumn();
  const table = resolveCategoryTable(role);
  const rows = await db
    .update(table)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(table.id, id))
    .returning();
  return rows[0] || null;
};

/**
 * Check if a category is referenced by live records
 * (Prevents hard-deleting categories that have live data)
 */
export const countReferences = async (categoryId, role = 'seller') => {
  if (isBuyerRole(role)) {
    const [buyerCount] = await db
      .select({ count: sql`count(*)::int` })
      .from(buyerProfiles)
      .where(eq(buyerProfiles.buyerCategoryId, categoryId));
    return buyerCount?.count || 0;
  }

  const [prodCount] = await db
    .select({ count: sql`count(*)::int` })
    .from(products)
    .where(eq(products.categoryId, categoryId));

  const [accessCount] = await db
    .select({ count: sql`count(*)::int` })
    .from(sellerCategoryAccess)
    .where(eq(sellerCategoryAccess.categoryId, categoryId));

  return (prodCount?.count || 0) + (accessCount?.count || 0);
};

/**
 * Permanently delete a category from PostgreSQL (clears FK references first so deletion always succeeds)
 */
export const deleteCategory = async (id, role = 'seller') => {
  if (isBuyerRole(role)) {
    await db
      .update(buyerProfiles)
      .set({ buyerCategoryId: null })
      .where(eq(buyerProfiles.buyerCategoryId, id));
    const [deleted] = await db
      .delete(buyerCategories)
      .where(eq(buyerCategories.id, id))
      .returning();
    return deleted || null;
  }

  await db
    .update(products)
    .set({ categoryId: null })
    .where(eq(products.categoryId, id));
  await db
    .delete(sellerCategoryAccess)
    .where(eq(sellerCategoryAccess.categoryId, id));
  const [deleted] = await db
    .delete(productCategories)
    .where(eq(productCategories.id, id))
    .returning();
  return deleted || null;
};