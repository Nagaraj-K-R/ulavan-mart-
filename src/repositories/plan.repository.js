import { eq, and, sql } from 'drizzle-orm';
import { db } from '../config/db.js';
import { membershipPlans } from '../models/schema.js';

/**
 * Repository: Membership Plans Data Access Layer
 * Interacts directly with public.membership_plans in Supabase PostgreSQL
 */

/**
 * Find an active membership plan by its unique ID
 * @param {string} id
 * @returns {Promise<object|null>}
 */
export const findActiveById = async (id) => {
  if (!id) return null;
  const normalizedId = String(id).trim().toUpperCase();
  const [plan] = await db
    .select()
    .from(membershipPlans)
    .where(and(eq(membershipPlans.id, normalizedId), eq(membershipPlans.isActive, true)))
    .limit(1);
  return plan || null;
};

/**
 * Find plan by ID regardless of active status (for historical lookups)
 * @param {string} id
 * @returns {Promise<object|null>}
 */
export const findById = async (id) => {
  if (!id) return null;
  const normalizedId = String(id).trim().toUpperCase();
  const [plan] = await db
    .select()
    .from(membershipPlans)
    .where(eq(membershipPlans.id, normalizedId))
    .limit(1);
  return plan || null;
};

/**
 * Retrieve all active plans, optionally filtered by role
 * @param {string} [role]
 * @returns {Promise<Array<object>>}
 */
export const findAllActive = async (role) => {
  if (role) {
    const normalizedRole = String(role).trim().toUpperCase();
    return await db
      .select()
      .from(membershipPlans)
      .where(and(eq(membershipPlans.isActive, true), eq(membershipPlans.role, normalizedRole)));
  }
  return await db
    .select()
    .from(membershipPlans)
    .where(eq(membershipPlans.isActive, true));
};

/**
 * Get the default active plan for a given role (e.g., 'SELLER')
 * @param {string} [role='SELLER']
 * @returns {Promise<object|null>}
 */
export const getDefaultPlan = async (role = 'SELLER') => {
  const normalizedRole = String(role).trim().toUpperCase();
  const [plan] = await db
    .select()
    .from(membershipPlans)
    .where(and(eq(membershipPlans.isActive, true), eq(membershipPlans.role, normalizedRole)))
    .limit(1);
  return plan || null;
};

/**
 * Create or seed a new membership plan
 * @param {object} planData
 * @returns {Promise<object>}
 */
export const create = async (planData) => {
  const [created] = await db
    .insert(membershipPlans)
    .values({
      ...planData,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: membershipPlans.id,
      set: {
        ...planData,
        updatedAt: new Date(),
      },
    })
    .returning();
  return created;
};

let sellerSlotsColumnEnsured = false;
export const ensureSellerSlotsColumn = async () => {
  if (sellerSlotsColumnEnsured) return;
  try {
    await db.execute(sql`
      ALTER TABLE public.membership_plans
      ADD COLUMN IF NOT EXISTS seller_slots integer
    `);
    sellerSlotsColumnEnsured = true;
  } catch (err) {
    console.warn('[PLAN] Could not ensure seller_slots column:', err.message);
  }
};

export const ensureDefaultPlansExist = async () => {
  await ensureSellerSlotsColumn();
  const defaults = [
    {
      id: 'SELLER_ANNUAL',
      name: 'Seller plan',
      role: 'SELLER',
      priceInPaise: 36500,
      currency: 'INR',
      durationDays: 365,
      sellerSlots: null,
      description: 'Showcase your products and reach interested buyers.',
      features: [
        'You can select multiple classifications. A ₹365 fee applies to each selected classification.',
        'Create your seller profile',
        'Submit products for approval',
        'Be discovered by potential buyers',
      ],
      isActive: true,
    },
    {
      id: 'BUYER_ANNUAL',
      name: 'Buyer access',
      role: 'BUYER',
      priceInPaise: 36500,
      currency: 'INR',
      durationDays: 365,
      sellerSlots: 10,
      description: 'Find produce and connect with agricultural suppliers.',
      features: [
        'Access to 10 sellers',
        'Discover agricultural products',
        'Send enquiries directly to sellers',
      ],
      isActive: true,
    },
    {
      id: 'BUYER_TOPUP_10',
      name: 'Additional 10 Seller Access Pack',
      role: 'BUYER',
      priceInPaise: 1000,
      currency: 'INR',
      durationDays: 365,
      sellerSlots: 10,
      description: 'Need more connections? Adds access to another 10 sellers.',
      features: [
        '+10 unique Seller enquiry slots',
        'Instant activation after Razorpay payment',
      ],
      isActive: true,
    },
  ];

  for (const plan of defaults) {
    await db
      .insert(membershipPlans)
      .values({
        ...plan,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoNothing({ target: membershipPlans.id });
  }
};

export const findAll = async () => {
  await ensureDefaultPlansExist();
  return await db.select().from(membershipPlans);
};

export const updateById = async (id, updates = {}) => {
  const normalizedId = String(id || '').trim().toUpperCase();
  const [updated] = await db
    .update(membershipPlans)
    .set({
      ...updates,
      updatedAt: new Date(),
    })
    .where(eq(membershipPlans.id, normalizedId))
    .returning();
  return updated || null;
};
