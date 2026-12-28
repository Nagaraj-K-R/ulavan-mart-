import crypto from 'node:crypto';
import { eq, desc, inArray, sql } from 'drizzle-orm';
import { db } from '../config/db.js';
import {
  users,
  sellerProfiles,
  buyerProfiles,
  applications,
  documents,
  products,
  productCategories,
  buyerCategories,
  categoryRequests,
} from '../models/schema.js';
import * as adminService from './admin.service.js';
import * as productService from './product.service.js';

let tablesReady = false;

const DEFAULT_SETTINGS = {
  platformName: 'Ulavan Santhai Direct Agricultural Marketplace',
  supportEmail: 'support@ulavansanthai.in',
  supportPhone: '+91 94433 00000',
  operatingState: 'Tamil Nadu',
  requirePattaVerification: true,
  autoApprovalBotEnabled: false,
};

export const ensureBotTables = async () => {
  if (tablesReady) return;
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS public.platform_settings (
      key VARCHAR(80) PRIMARY KEY,
      value JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS public.bot_audit_logs (
      id VARCHAR(64) PRIMARY KEY,
      entity_type VARCHAR(20) NOT NULL,
      entity_id VARCHAR(64) NOT NULL,
      entity_name VARCHAR(200) NOT NULL DEFAULT '',
      decision VARCHAR(20) NOT NULL,
      reason TEXT NOT NULL DEFAULT '',
      checks JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  tablesReady = true;
};

export const getGovernanceSettings = async () => {
  await ensureBotTables();
  const res = await db.execute(sql`
    SELECT value, updated_at FROM public.platform_settings WHERE key = 'governance' LIMIT 1
  `);
  const rows = Array.isArray(res) ? res : res?.rows || [];
  const val = rows[0]?.value && typeof rows[0].value === 'object' ? rows[0].value : {};
  return {
    ...DEFAULT_SETTINGS,
    ...val,
    autoApprovalBotEnabled: Boolean(val.autoApprovalBotEnabled),
    updatedAt: rows[0]?.updated_at || null,
  };
};

export const updateGovernanceSettings = async (updates = {}) => {
  await ensureBotTables();
  const cur = await getGovernanceSettings();
  const next = {
    platformName: updates.platformName !== undefined ? String(updates.platformName).trim() : cur.platformName,
    supportEmail: updates.supportEmail !== undefined ? String(updates.supportEmail).trim() : cur.supportEmail,
    supportPhone: updates.supportPhone !== undefined ? String(updates.supportPhone).trim() : cur.supportPhone,
    operatingState: cur.operatingState,
    requirePattaVerification:
      updates.requirePattaVerification !== undefined
        ? Boolean(updates.requirePattaVerification)
        : cur.requirePattaVerification,
    autoApprovalBotEnabled:
      updates.autoApprovalBotEnabled !== undefined
        ? Boolean(updates.autoApprovalBotEnabled)
        : cur.autoApprovalBotEnabled,
  };

  await db.execute(sql`
    INSERT INTO public.platform_settings (key, value, updated_at)
    VALUES ('governance', ${JSON.stringify(next)}::jsonb, NOW())
    ON CONFLICT (key) DO UPDATE SET
      value = EXCLUDED.value,
      updated_at = NOW()
  `);

  return next;
};

export const isAutoApprovalBotEnabled = async () => {
  const settings = await getGovernanceSettings();
  return Boolean(settings.autoApprovalBotEnabled);
};

const logBotDecision = async ({ entityType, entityId, entityName, decision, reason, checks = [] }) => {
  await ensureBotTables();
  const id = `BOT_${Date.now()}_${crypto.randomInt(1000, 9999)}`;
  await db.execute(sql`
    INSERT INTO public.bot_audit_logs (id, entity_type, entity_id, entity_name, decision, reason, checks)
    VALUES (${id}, ${entityType}, ${entityId}, ${String(entityName || '')}, ${decision}, ${String(reason || '')}, ${JSON.stringify(checks)}::jsonb)
  `);
  return { id, entityType, entityId, entityName, decision, reason, checks, createdAt: new Date().toISOString() };
};

export const getBotAuditLogs = async (limit = 30) => {
  await ensureBotTables();
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 30));
  const res = await db.execute(sql`
    SELECT * FROM public.bot_audit_logs
    ORDER BY created_at DESC
    LIMIT ${safeLimit}
  `);
  const rows = Array.isArray(res) ? res : res?.rows || [];
  return rows.map((r) => ({
    id: r.id,
    entityType: r.entity_type,
    entityId: r.entity_id,
    entityName: r.entity_name,
    decision: r.decision,
    reason: r.reason,
    checks: Array.isArray(r.checks) ? r.checks : [],
    createdAt: r.created_at,
  }));
};

export const recordAdminAuditLog = async ({
  entityType = 'ADMIN_ACTION',
  entityId = '',
  entityName = '',
  decision = 'LOGGED',
  reason = '',
  adminEmail = 'Administrator',
} = {}) => {
  await ensureBotTables();
  const id = `ADM_${Date.now()}_${crypto.randomInt(1000, 9999)}`;
  const checks = [{ check: 'actor', label: String(adminEmail || 'Administrator') }];
  await db.execute(sql`
    INSERT INTO public.bot_audit_logs (id, entity_type, entity_id, entity_name, decision, reason, checks)
    VALUES (
      ${id},
      ${String(entityType || 'ADMIN_ACTION').slice(0, 20)},
      ${String(entityId || id).slice(0, 64)},
      ${String(entityName || '').slice(0, 200)},
      ${String(decision || 'LOGGED').slice(0, 20)},
      ${String(reason || '')},
      ${JSON.stringify(checks)}::jsonb
    )
  `);
  return {
    id,
    entityType,
    entityId,
    entityName,
    decision,
    reason,
    checks,
    createdAt: new Date().toISOString(),
  };
};

export const getLiveEnquiriesCount = async () => {
  try {
    const res = await db.execute(sql`SELECT COUNT(*)::int AS cnt FROM public.enquiries`);
    const rows = Array.isArray(res) ? res : res?.rows || [];
    return Number(rows[0]?.cnt || 0);
  } catch {
    return 0;
  }
};

const isValidDocRecord = (doc) => {
  if (!doc) return false;
  const hasUrl = Boolean(doc.fileUrl && String(doc.fileUrl).trim().length > 5);
  const hasName = Boolean(doc.fileName && String(doc.fileName).trim().length > 0);
  const validSize = doc.fileSize === null || doc.fileSize === undefined || Number(doc.fileSize) > 0;
  const ext = String(doc.fileName || '').split('.').pop().toLowerCase();
  const validExt = !ext || ['pdf', 'jpg', 'jpeg', 'png', 'webp'].includes(ext);
  return hasUrl && hasName && validSize && validExt;
};

/**
 * Evaluate a Seller or Buyer onboarding application & its uploaded documents.
 */
export const evaluateAndProcessApplication = async (userId, role = 'SELLER') => {
  const normRole = String(role || 'SELLER').toUpperCase() === 'BUYER' ? 'BUYER' : 'SELLER';
  const [userRow] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!userRow) return null;

  const userDocs = await db.select().from(documents).where(eq(documents.userId, userId));
  const failures = [];
  const checks = [];

  if (!userRow.name || String(userRow.name).trim().length < 2) {
    failures.push('Missing valid full name');
  } else {
    checks.push('Name verified');
  }

  if (!userRow.email || !String(userRow.email).includes('@')) {
    failures.push('Invalid email address');
  } else {
    checks.push('Email verified');
  }

  if (!userRow.mobile || String(userRow.mobile).replace(/\D/g, '').length < 10) {
    failures.push('Invalid 10-digit mobile number');
  } else {
    checks.push('Mobile number verified');
  }

  if (normRole === 'SELLER') {
    const [sp] = await db.select().from(sellerProfiles).where(eq(sellerProfiles.userId, userId)).limit(1);
    const [catReq] = await db
      .select({
        id: categoryRequests.id,
        status: categoryRequests.status,
        sellerProfileId: categoryRequests.sellerProfileId,
        businessContext: categoryRequests.businessContext,
      })
      .from(categoryRequests)
      .where(eq(categoryRequests.userId, userId))
      .orderBy(desc(categoryRequests.createdAt))
      .limit(1);

    const spTypes = Array.isArray(sp?.sellerType) ? sp.sellerType : [];
    const hasSellerCatReq = Boolean(
      catReq &&
        (catReq.sellerProfileId === sp?.id ||
          String(catReq.businessContext?.role || '').toUpperCase() === 'SELLER')
    );
    const isTwoStepOtherSeller =
      hasSellerCatReq ||
      Boolean(sp?.categoryDetails?.resolvedCategoryMapping) ||
      sp?.categoryDetails?.adminStatus === 'Details Required' ||
      spTypes.some((t) => String(t).trim().toUpperCase() === 'OTHER');

    if (isTwoStepOtherSeller) {
      return {
        skipped: true,
        decision: null,
        reason: 'Custom "Other" seller classification requires 2-step manual Admin approval.',
      };
    }

    if (!sp) {
      failures.push('Seller profile missing');
    } else {
      const types = Array.isArray(sp.sellerType) ? sp.sellerType : [];
      if (!sp.district || !String(sp.district).trim()) {
        failures.push('District / location missing');
      } else {
        checks.push(`District verified (${sp.district})`);
      }

      // GST onboarding check removed per onboarding flow simplifications

      // Check required documents configured on seller categories
      const allCats = await db.select().from(productCategories).where(eq(productCategories.isActive, true));
      const matchedCats = allCats.filter((c) =>
        types.some(
          (t) =>
            String(t).toLowerCase() === String(c.id).toLowerCase() ||
            String(t).toLowerCase() === String(c.name).toLowerCase()
        )
      );

      const requiredDocKeys = new Set();
      for (const cat of matchedCats) {
        const reqDocs = Array.isArray(cat.requiredDocuments) ? cat.requiredDocuments : [];
        for (const d of reqDocs) {
          if (typeof d === 'string') requiredDocKeys.add(d.toUpperCase());
          else if (d && d.required !== false && (d.key || d.id || d.name)) {
            requiredDocKeys.add(String(d.key || d.id || d.name).toUpperCase());
          }
        }
      }

      for (const reqKey of requiredDocKeys) {
        const foundDoc = userDocs.find((ud) => String(ud.documentType || '').toUpperCase() === reqKey);
        if (!foundDoc || !isValidDocRecord(foundDoc)) {
          failures.push(`Missing or invalid required document: ${reqKey}`);
        } else {
          checks.push(`Document verified: ${reqKey}`);
        }
      }
      if (requiredDocKeys.size === 0) {
        checks.push(`Documents checked (${userDocs.length} uploaded)`);
      }
    }

    const decision = 'APPROVED';
    const reason =
      failures.length === 0
        ? 'Auto-approved by Unattended Bot: Profile details and required documents verified.'
        : `Auto-approved by Unattended Bot (Auto-Approve All mode active; notes: ${failures.join('; ')})`;

    const updatedSeller = await adminService.updateSellerService(sp?.id || userId, {
      status: decision === 'APPROVED' ? 'Approved' : 'Rejected',
      adminComments: reason,
    });
    if (!updatedSeller) return null;

    return logBotDecision({
      entityType: 'SELLER',
      entityId: userId,
      entityName: userRow.name,
      decision,
      reason,
      checks,
    });
  }

  // BUYER evaluation
  const [bp] = await db.select().from(buyerProfiles).where(eq(buyerProfiles.userId, userId)).limit(1);
  const [buyerCatReq] = await db
    .select({
      id: categoryRequests.id,
      status: categoryRequests.status,
      businessContext: categoryRequests.businessContext,
    })
    .from(categoryRequests)
    .where(eq(categoryRequests.userId, userId))
    .orderBy(desc(categoryRequests.createdAt))
    .limit(1);

  const hasBuyerCatReq = Boolean(
    buyerCatReq &&
      String(buyerCatReq.businessContext?.role || '').toUpperCase() === 'BUYER'
  );
  const isTwoStepOtherBuyer =
    hasBuyerCatReq ||
    Boolean(bp?.categoryDetails?.resolvedCategoryMapping) ||
    bp?.categoryDetails?.adminStatus === 'Details Required' ||
    String(bp?.buyerType || '').trim().toUpperCase() === 'OTHER';

  if (isTwoStepOtherBuyer) {
    return {
      skipped: true,
      decision: null,
      reason: 'Custom "Other" buyer classification requires 2-step manual Admin approval.',
    };
  }

  if (!bp) {
    failures.push('Buyer profile missing');
  } else {
    if (!bp.district || !String(bp.district).trim()) {
      failures.push('District / location missing');
    } else {
      checks.push(`District verified (${bp.district})`);
    }

    const allBuyerCats = await db.select().from(buyerCategories).where(eq(buyerCategories.isActive, true));
    const matchedCat = allBuyerCats.find(
      (c) =>
        c.id === bp.buyerCategoryId ||
        String(c.name).toLowerCase() === String(bp.buyerType || '').toLowerCase()
    );
    if (matchedCat) {
      const reqDocs = Array.isArray(matchedCat.requiredDocuments) ? matchedCat.requiredDocuments : [];
      for (const d of reqDocs) {
        const key = typeof d === 'string' ? d.toUpperCase() : d?.required !== false ? String(d?.key || d?.id || d?.name || '').toUpperCase() : '';
        if (!key) continue;
        const foundDoc = userDocs.find((ud) => String(ud.documentType || '').toUpperCase() === key);
        if (!foundDoc || !isValidDocRecord(foundDoc)) {
          failures.push(`Missing or invalid required document: ${key}`);
        } else {
          checks.push(`Document verified: ${key}`);
        }
      }
    }
  }

  const decision = 'APPROVED';
  const reason =
    failures.length === 0
      ? 'Auto-approved by Unattended Bot: Buyer profile and verification documents verified.'
      : `Auto-approved by Unattended Bot (Auto-Approve All mode active; notes: ${failures.join('; ')})`;

  const updatedBuyer = await adminService.updateBuyerService(bp?.id || userId, {
    status: decision === 'APPROVED' ? 'Approved' : 'Rejected',
    adminComments: reason,
  });
  if (!updatedBuyer) return null;

  return logBotDecision({
    entityType: 'BUYER',
    entityId: userId,
    entityName: bp?.businessName || userRow.name,
    decision,
    reason,
    checks,
  });
};

/**
 * Evaluate a submitted Seller product listing (images, MOQ, origin, description, category fields).
 */
export const evaluateAndProcessProduct = async (productId) => {
  const [prod] = await db.select().from(products).where(eq(products.id, productId)).limit(1);
  if (!prod) return null;

  const failures = [];
  const checks = [];

  if (!prod.name || String(prod.name).trim().length < 2) {
    failures.push('Product name is too short');
  } else {
    checks.push('Product name verified');
  }

  if (!prod.description || String(prod.description).trim().length < 5 || prod.description === 'No description provided.') {
    failures.push('Meaningful product description is required');
  } else {
    checks.push('Description verified');
  }

  const imgs = Array.isArray(prod.images) ? prod.images.filter((i) => i && i.url && String(i.url).trim().length > 5) : [];
  if (imgs.length === 0) {
    failures.push('At least 1 valid uploaded product image is required');
  } else {
    checks.push(`${imgs.length} product image(s) verified`);
  }

  const moqQty = Number(prod.moq?.quantity || 0);
  if (!moqQty || moqQty <= 0) {
    failures.push('Valid MOQ quantity (> 0) is required');
  } else {
    checks.push(`MOQ verified (${moqQty} ${prod.moq?.unit || 'kg'})`);
  }

  const origin = prod.originLocation?.placeOfOrigin || prod.originLocation?.productionLocation;
  if (!origin || !String(origin).trim()) {
    failures.push('Place of origin is required');
  } else {
    checks.push(`Origin verified (${origin})`);
  }

  const decision = 'APPROVED';
  const reason =
    failures.length === 0
      ? 'Auto-approved by Unattended Bot: Product images, MOQ, origin & details verified.'
      : `Auto-approved by Unattended Bot (Auto-Approve All mode active; notes: ${failures.join('; ')})`;

  await productService.updateProductStatusService(productId, {
    status: decision === 'APPROVED' ? 'PUBLISHED' : 'REJECTED',
    adminComments: reason,
  });

  return logBotDecision({
    entityType: 'PRODUCT',
    entityId: productId,
    entityName: prod.name,
    decision,
    reason,
    checks,
  });
};

/**
 * Scan all currently pending Sellers, Buyers, and Products and run the Bot on each.
 */
export const runBotOnPendingQueue = async () => {
  const [pendingApps, allSellers, allBuyers, pendingProducts] = await Promise.all([
    db
      .select()
      .from(applications)
      .where(inArray(applications.overallStatus, ['PENDING_REVIEW', 'SUBMITTED', 'UNDER_REVIEW', 'PENDING', 'PAYMENT_PENDING'])),
    db.select().from(sellerProfiles),
    db.select().from(buyerProfiles),
    db
      .select()
      .from(products)
      .where(inArray(products.status, ['SUBMITTED', 'UNDER_REVIEW', 'PENDING', 'PENDING_REVIEW', 'APPROVED'])),
  ]);

  const results = [];
  const seenUserRoles = new Set();

  for (const app of pendingApps) {
    const key = `${app.userId}:${app.role}`;
    if (seenUserRoles.has(key)) continue;
    seenUserRoles.add(key);
    const res = await evaluateAndProcessApplication(app.userId, app.role).catch(() => null);
    if (res) results.push(res);
  }

  for (const sp of allSellers) {
    const st = String(sp?.categoryDetails?.adminStatus || '').toLowerCase();
    if (st === 'approved' || st === 'rejected' || st === 'suspended') continue;
    const key = `${sp.userId}:SELLER`;
    if (seenUserRoles.has(key)) continue;
    seenUserRoles.add(key);
    const res = await evaluateAndProcessApplication(sp.userId, 'SELLER').catch(() => null);
    if (res) results.push(res);
  }

  for (const bp of allBuyers) {
    const st = String(bp?.categoryDetails?.adminStatus || '').toLowerCase();
    if (st === 'approved' || st === 'rejected' || st === 'suspended') continue;
    const key = `${bp.userId}:BUYER`;
    if (seenUserRoles.has(key)) continue;
    seenUserRoles.add(key);
    const res = await evaluateAndProcessApplication(bp.userId, 'BUYER').catch(() => null);
    if (res) results.push(res);
  }

  for (const prod of pendingProducts) {
    const res = await evaluateAndProcessProduct(prod.id).catch(() => null);
    if (res) results.push(res);
  }

  return {
    processed: results.length,
    approved: results.filter((r) => r.decision === 'APPROVED').length,
    rejected: results.filter((r) => r.decision === 'REJECTED').length,
    skipped: results.filter((r) => r.decision === 'SKIPPED').length,
    results,
  };
};

