import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db } from '../config/db.js';
import { products, buyerProfiles } from '../models/schema.js';
import * as categoryRepository from '../repositories/category.repository.js';

const normalizeRequiredDocuments = (docs = []) => {
  if (!Array.isArray(docs)) return [];
  const seen = new Set();
  const normalized = [];

  for (const item of docs) {
    if (item && typeof item === 'object') {
      const type = String(item.type || item.documentType || item.code || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      if (!type || seen.has(type)) continue;
      seen.add(type);
      normalized.push({ type, required: Boolean(item.required) });
    } else {
      const type = String(item || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      if (!type || seen.has(type)) continue;
      seen.add(type);
      normalized.push(type);
    }
  }

  return normalized;
};

/**
 * Normalizes dynamic form_schema or onboarding_schema array submitted by Admin
 * Ensures every field has a safe snake/camel key, label, valid input type, and boolean required flag
 */
const normalizeFormSchema = (schema = []) => {
  if (!Array.isArray(schema)) return [];
  const allowedTypes = new Set(['text', 'number', 'select', 'textarea', 'date', 'yesno']);
  const usedKeys = new Set();

  return schema
    .filter((f) => f && String(f.label || f.key || '').trim())
    .map((f) => {
      const label = String(f.label || f.key).trim();
      const rawKey = String(f.key || label)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      const baseKey = rawKey || `field_${crypto.randomInt(100, 999)}`;
      let uniqueKey = baseKey;
      let suffix = 2;
      while (usedKeys.has(uniqueKey)) {
        uniqueKey = `${baseKey}_${suffix}`;
        suffix += 1;
      }
      usedKeys.add(uniqueKey);
      const type = allowedTypes.has(String(f.type).toLowerCase())
        ? String(f.type).toLowerCase()
        : 'text';

      const parsedExactLen = Number(f.exactLength ?? f.maxLength);
      return {
        key: uniqueKey,
        label,
        type,
        required: Boolean(f.required),
        ...(Number.isFinite(parsedExactLen) && parsedExactLen > 0
          ? { exactLength: Math.round(parsedExactLen) }
          : {}),
        ...(type === 'select' && Array.isArray(f.options)
          ? { options: f.options.map((o) => String(o).trim()).filter(Boolean) }
          : {}),
        ...(f.followUpKey ? { followUpKey: String(f.followUpKey).trim() } : {}),
        ...(f.followUpLabel ? { followUpLabel: String(f.followUpLabel).trim() } : {}),
      };
    });
};

const normalizeRole = (role = 'seller') =>
  String(role || 'seller').trim().toLowerCase() === 'buyer' ? 'buyer' : 'seller';

const resolveCategoryTarget = async (id, roleInput) => {
  if (roleInput) {
    const role = normalizeRole(roleInput);
    const existing = await categoryRepository.findById(id, role);
    return { existing, role };
  }

  const primaryRole = String(id || '').startsWith('cat_buyer_') ? 'buyer' : 'seller';
  const fallbackRole = primaryRole === 'buyer' ? 'seller' : 'buyer';

  const primary = await categoryRepository.findById(id, primaryRole);
  if (primary) return { existing: primary, role: primaryRole };

  const secondary = await categoryRepository.findById(id, fallbackRole);
  return { existing: secondary, role: fallbackRole };
};

const enrichCategoryWithPrice = (cat) => ({
  ...cat,
  formSchema: Array.isArray(cat.formSchema) ? cat.formSchema : [],
  priceRupees: cat.priceInPaise ? Math.round(cat.priceInPaise / 100) : 365,
});

/**
 * Public: Get all active categories with pricing, subcategories, required docs, and dynamic form fields
 */
export const getActiveCategoriesService = async (roleInput = 'seller') => {
  const role = normalizeRole(roleInput);
  const rows = await categoryRepository.findAllActiveWithPlans(role);
  return rows.map(enrichCategoryWithPrice);
};

/**
 * Admin: Get all categories (active + inactive)
 */
export const getAllCategoriesAdminService = async (roleInput = 'seller') => {
  const role = normalizeRole(roleInput);
  const rows = await categoryRepository.findAllWithPlans(role);
  return rows.map(enrichCategoryWithPrice);
};

/**
 * Admin: Create a new category with dynamic schemas & required_documents
 */
export const createCategoryService = async (payload = {}, roleInput) => {
  const role = normalizeRole(roleInput || payload.role);
  const name = String(payload.name || '').trim();
  if (!name) {
    const error = new Error('Category name is required.');
    error.statusCode = 400;
    throw error;
  }

  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const prefix = role === 'buyer' ? 'cat_buyer_' : 'cat_';
  const id = `${prefix}${slug}_${crypto.randomInt(100, 999)}`;

  const dup = await categoryRepository.findDuplicateCategory({ name, role });
  if (dup) {
    const error = new Error(
      `Category "${dup.name}" already exists (case-insensitive). Please edit the existing category instead of creating a duplicate.`
    );
    error.statusCode = 409;
    throw error;
  }

  const subcategories = Array.isArray(payload.subcategories)
    ? payload.subcategories.map((s) => String(s).trim()).filter(Boolean)
    : [];

  const requiredDocuments = normalizeRequiredDocuments(payload.requiredDocuments);

  const onboardingSchema = normalizeFormSchema(payload.onboardingSchema);
  const insertData = {
    id,
    name,
    description: payload.description ? String(payload.description).trim() : null,
    planId: payload.planId || (role === 'buyer' ? 'BUYER_ANNUAL' : 'SELLER_ANNUAL'),
    subcategories,
    requiredDocuments,
    ...(role === 'seller'
      ? {
          formSchema: normalizeFormSchema(payload.formSchema),
          imageUrl: payload.imageUrl ? String(payload.imageUrl).trim() : '',
          showOnBuyerHome: Boolean(payload.showOnBuyerHome),
        }
      : {
          requiresBusinessName:
            payload.requiresBusinessName !== undefined ? Boolean(payload.requiresBusinessName) : true,
          ...(payload.maxKg !== undefined
            ? { maxKg: Number(payload.maxKg) > 0 ? Math.round(Number(payload.maxKg)) : null }
            : {}),
        }),
    onboardingSchema,
    sortOrder: Number.isFinite(Number(payload.sortOrder)) ? Number(payload.sortOrder) : 0,
    isActive: payload.isActive !== false,
  };

  return await categoryRepository.createCategory(insertData, role);
};

/**
 * Admin: Update an existing category
 */
export const updateCategoryService = async (id, payload = {}, roleInput) => {
  const { existing, role } = await resolveCategoryTarget(id, roleInput || payload.role);
  if (!existing) {
    const error = new Error('Category not found.');
    error.statusCode = 404;
    throw error;
  }

  const updates = {};
  if (payload.name !== undefined) updates.name = String(payload.name).trim();
  if (updates.name) {
    const dup = await categoryRepository.findDuplicateCategory({
      name: updates.name,
      excludeId: id,
      role,
    });
    if (dup) {
      const error = new Error(
        `Category "${dup.name}" already exists (case-insensitive). Duplicate category names are not allowed.`
      );
      error.statusCode = 409;
      throw error;
    }
  }
  if (payload.description !== undefined) updates.description = String(payload.description || '').trim();
  if (payload.planId !== undefined) updates.planId = payload.planId;
  if (payload.sortOrder !== undefined) updates.sortOrder = Number(payload.sortOrder) || 0;
  if (payload.isActive !== undefined) updates.isActive = Boolean(payload.isActive);

  if (Array.isArray(payload.subcategories)) {
    updates.subcategories = payload.subcategories.map((s) => String(s).trim()).filter(Boolean);
  }
  if (Array.isArray(payload.requiredDocuments)) {
    updates.requiredDocuments = normalizeRequiredDocuments(payload.requiredDocuments);
  }
  if (role === 'seller' && Array.isArray(payload.formSchema)) {
    updates.formSchema = normalizeFormSchema(payload.formSchema);
  }
  if (role === 'seller' && payload.imageUrl !== undefined) {
    updates.imageUrl = String(payload.imageUrl || '').trim();
  }
  if (role === 'seller' && payload.showOnBuyerHome !== undefined) {
    updates.showOnBuyerHome = Boolean(payload.showOnBuyerHome);
  }
  if (role === 'buyer' && payload.requiresBusinessName !== undefined) {
    updates.requiresBusinessName = Boolean(payload.requiresBusinessName);
  }
  if (role === 'buyer' && payload.maxKg !== undefined) {
    updates.maxKg = Number(payload.maxKg) > 0 ? Math.round(Number(payload.maxKg)) : null;
  }
  if (Array.isArray(payload.onboardingSchema)) {
    updates.onboardingSchema = normalizeFormSchema(payload.onboardingSchema);
  }

  const updated = await categoryRepository.updateCategory(id, updates, role);

  // Keep linked display snapshots synced when Admin renames a category
  if (updated && updates.name && updates.name !== existing.name) {
    if (role === 'seller') {
      await db
        .update(products)
        .set({ category: updates.name, updatedAt: new Date() })
        .where(eq(products.categoryId, id))
        .catch(() => {});
    } else if (role === 'buyer') {
      await db
        .update(buyerProfiles)
        .set({ buyerType: updates.name, updatedAt: new Date() })
        .where(eq(buyerProfiles.buyerCategoryId, id))
        .catch(() => {});
    }
  }

  return updated;
};

/**
 * Admin: Soft toggle category active/inactive (never breaks existing records)
 */
export const toggleCategoryStatusService = async (id, isActive, roleInput) => {
  const { existing, role } = await resolveCategoryTarget(id, roleInput);
  if (!existing) {
    const error = new Error('Category not found.');
    error.statusCode = 404;
    throw error;
  }

  const nextState = typeof isActive === 'boolean' ? isActive : !existing.isActive;
  return await categoryRepository.updateCategory(id, { isActive: nextState }, role);
};

/**
 * Admin: Permanently delete a category from PostgreSQL
 */
export const deleteCategoryService = async (id, roleInput) => {
  const { existing, role } = await resolveCategoryTarget(id, roleInput);
  if (!existing) {
    const error = new Error('Category not found.');
    error.statusCode = 404;
    throw error;
  }
  return await categoryRepository.deleteCategory(id, role);
};