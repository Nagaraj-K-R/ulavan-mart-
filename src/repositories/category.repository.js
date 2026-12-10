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

const isBuyerRole = (role = 'seller') => String(role || 'seller').trim().toLowerCase() === 'buyer';

const resolveCategoryTable = (role = 'seller') =>
  isBuyerRole(role) ? buyerCategories : productCategories;

const buildPlanJoinSelect = (table, includeTimestamps = false) => ({
  id: table.id,
  code: table.code,
  name: table.name,
  description: table.description,
  planId: table.planId,
  subcategories: table.subcategories,
  requiredDocuments: table.requiredDocuments,
  ...(table === productCategories
    ? { formSchema: productCategories.formSchema, imageUrl: productCategories.imageUrl }
    : {}),
  onboardingSchema: table.onboardingSchema,
  ...(table === buyerCategories
    ? { requiresBusinessName: buyerCategories.requiresBusinessName }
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
        eq(sql`UPPER(${buyerCategories.code})`, raw.toUpperCase()),
        eq(sql`LOWER(${buyerCategories.name})`, raw.toLowerCase())
      )
    )
    .limit(1);
  return rows[0] || null;
};

/**
 * Create a new Admin-defined category
 */
export const createCategory = async (data, role = 'seller') => {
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