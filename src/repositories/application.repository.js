import { eq, and, desc } from 'drizzle-orm';
import { db } from '../config/db.js';
import { applications } from '../models/schema.js';

/**
 * Repository: Applications Data Access Layer
 */

export const upsert = async (id, appData) => {
  const [existing] = await db
    .select()
    .from(applications)
    .where(eq(applications.id, id))
    .limit(1);

  const now = new Date();

  if (existing) {
    const [updated] = await db
      .update(applications)
      .set({
        ...appData,
        updatedAt: now,
      })
      .where(eq(applications.id, id))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(applications)
    .values({
      id,
      ...appData,
      submittedAt: appData.submittedAt || now,
      updatedAt: now,
    })
    .returning();
  return created;
};

export const findById = async (id) => {
  const [app] = await db
    .select()
    .from(applications)
    .where(eq(applications.id, id))
    .limit(1);
  return app || null;
};

export const findLatestByUserId = async (userId) => {
  const [app] = await db
    .select()
    .from(applications)
    .where(eq(applications.userId, userId))
    .orderBy(desc(applications.submittedAt))
    .limit(1);
  return app || null;
};

export const findLatestByUserIdAndRole = async (userId, role) => {
  const normalizedRole = String(role || '').trim().toUpperCase();
  const [app] = await db
    .select()
    .from(applications)
    .where(
      and(
        eq(applications.userId, userId),
        eq(applications.role, normalizedRole)
      )
    )
    .orderBy(desc(applications.submittedAt))
    .limit(1);
  return app || null;
};

export const promotePendingApplication = async (userId, role, nextStatus) => {
  const normalizedRole = String(role || '').trim().toUpperCase();
  const [promoted] = await db
    .update(applications)
    .set({
      overallStatus: nextStatus,
      adminComments:
        normalizedRole === 'SELLER'
          ? nextStatus === 'APPROVED'
            ? 'Activation payment confirmed. Seller account is now active.'
            : 'Payment confirmed. Application queued for Admin verification.'
          : 'Payment confirmed. Buyer account activated.',
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(applications.userId, userId),
        eq(applications.role, normalizedRole),
        eq(applications.overallStatus, 'PAYMENT_PENDING')
      )
    )
    .returning();
  return promoted || null;
};

export const markSellerPaymentActivated = async (userId) => {
  const [updated] = await db
    .update(applications)
    .set({
      overallStatus: 'APPROVED',
      adminComments: 'Verified & Payment Completed. Seller account is active.',
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(applications.userId, userId),
        eq(applications.role, 'SELLER'),
        eq(applications.overallStatus, 'APPROVED')
      )
    )
    .returning();
  return updated || null;
};

