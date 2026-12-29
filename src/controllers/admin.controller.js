import * as adminService from '../services/admin.service.js';
import * as autoBotService from '../services/autoBot.service.js';
import * as enquiryRepository from '../repositories/enquiry.repository.js';

/**
 * Controller: Admin Login
 * @route POST /api/v1/admin/login
 */
export const adminLogin = async (req, res) => {
  try {
    const result = await adminService.adminLoginService(req.body);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Internal server error. Please try again later.',
    });
  }
};

/**
 * Controller: Get all buyers with user details for Admin Portal
 * @route GET /api/v1/admin/buyers
 * @route GET /api/admin/buyers
 * @route GET /api/v1/buyer/all
 */
export const getAllBuyers = async (req, res) => {
  try {
    const buyers = await adminService.getAllBuyersService();
    return res.status(200).json({
      success: true,
      count: buyers.length,
      data: buyers,
    });
  } catch (err) {
    console.error('[ADMIN BUYERS ERROR]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch buyers list.',
    });
  }
};

/**
 * Controller: Update buyer profile by ID
 * @route PATCH /api/v1/admin/buyers/:id
 * @route PUT /api/v1/admin/buyers/:id
 */
export const updateBuyer = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body || {};
    const updated = await adminService.updateBuyerService(id, updateData);
    return res.status(200).json({
      success: true,
      message: 'Buyer profile updated successfully.',
      data: updated,
    });
  } catch (err) {
    console.error('[ADMIN UPDATE BUYER ERROR]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to update buyer profile.',
    });
  }
};

/**
 * Controller: Get all sellers with user details for Admin Portal
 * @route GET /api/v1/admin/sellers
 * @route GET /api/admin/sellers
 * @route GET /api/v1/seller/all
 */
export const getAllSellers = async (req, res) => {
  try {
    const sellers = await adminService.getAllSellersService();
    return res.status(200).json({
      success: true,
      count: sellers.length,
      data: sellers,
    });
  } catch (err) {
    console.error('[ADMIN SELLERS ERROR]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch sellers list.',
    });
  }
};

/**
 * Controller: Update seller profile / status by ID
 * @route PATCH /api/v1/admin/sellers/:id
 * @route PUT /api/v1/admin/sellers/:id
 */
export const updateSeller = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body || {};
    const updated = await adminService.updateSellerService(id, updateData);
    return res.status(200).json({
      success: true,
      message: 'Seller profile updated successfully.',
      data: updated,
    });
  } catch (err) {
    console.error('[ADMIN UPDATE SELLER ERROR]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to update seller profile.',
    });
  }
};

/**
 * Controller: Resolve an "Other" Seller Classification Request (Map Existing / Create New / Reject)
 * @route POST /api/v1/admin/sellers/:id/category-request/resolve
 */
export const resolveSellerCategoryRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await adminService.resolveSellerCategoryRequestService(id, req.body || {}, req.user || null);
    return res.status(200).json({
      success: true,
      message:
        result.action === 'REJECT'
          ? 'Custom classification request rejected and seller application declined.'
          : result.action === 'CREATE_NEW'
            ? `New category "${result.category?.name}" created and seller approved.`
            : `Mapped custom request to "${result.category?.name}" and approved seller.`,
      data: result,
    });
  } catch (err) {
    console.error('[ADMIN RESOLVE CATEGORY REQUEST ERROR]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to process custom classification request.',
    });
  }
};

export const approveSellerCategoryUnlockRequest = async (req, res) => {
  try {
    const { id, requestId } = req.params;
    const result = await adminService.approveSellerCategoryUnlockRequestService(
      id,
      requestId,
      req.body || {},
      req.user || null
    );
    return res.status(200).json({
      success: true,
      message:
        result.decision === 'APPROVED'
          ? `Approved! Seller can now pay to unlock "${result.categoryRequest?.resolvedCategoryName || result.categoryRequest?.requestedName}".`
          : 'Category unlock request rejected.',
      data: result,
    });
  } catch (err) {
    console.error('[ADMIN APPROVE CATEGORY UNLOCK ERROR]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to update category unlock approval.',
    });
  }
};

export const resolveBuyerCategoryRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await adminService.resolveBuyerCategoryRequestService(id, req.body || {}, req.user || null);
    return res.status(200).json({
      success: true,
      message:
        result.action === 'REJECT'
          ? 'Custom buyer classification request rejected and buyer application declined.'
          : result.action === 'CREATE_NEW'
            ? `New buyer category "${result.category?.name}" created and buyer approved.`
            : `Mapped custom request to "${result.category?.name}" and approved buyer.`,
      data: result,
    });
  } catch (err) {
    console.error('[ADMIN RESOLVE BUYER CATEGORY REQUEST ERROR]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to resolve custom buyer category request.',
    });
  }
};

/**
 * Controller: Get all payments with user details for Admin Portal
 * @route GET /api/v1/admin/payments
 */
export const getAllPayments = async (req, res) => {
  try {
    const paymentsList = await adminService.getAllPaymentsService();
    return res.status(200).json({
      success: true,
      count: paymentsList.length,
      data: paymentsList,
    });
  } catch (err) {
    console.error('[ADMIN PAYMENTS ERROR]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch payments list.',
    });
  }
};

export const getAdminSettings = async (_req, res) => {
  try {
    const [settings, logs] = await Promise.all([
      autoBotService.getGovernanceSettings(),
      autoBotService.getBotAuditLogs(30),
    ]);
    return res.status(200).json({ success: true, settings, logs });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: err.message || 'Failed to fetch platform settings.',
    });
  }
};

export const updateAdminSettings = async (req, res) => {
  try {
    const settings = await autoBotService.updateGovernanceSettings(req.body || {});
    if (settings.autoApprovalBotEnabled && req.body?.runNow !== false) {
      autoBotService.runBotOnPendingQueue().catch((err) => {
        console.error('[AUTO-BOT ASYNC QUEUE ERROR]', err?.message || err);
      });
    }
    const logs = await autoBotService.getBotAuditLogs(30);
    return res.status(200).json({ success: true, settings, botSummary: null, logs });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: err.message || 'Failed to save platform settings.',
    });
  }
};

export const runAdminAutoBot = async (_req, res) => {
  try {
    const summary = await autoBotService.runBotOnPendingQueue();
    const logs = await autoBotService.getBotAuditLogs(30);
    return res.status(200).json({ success: true, summary, logs });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: err.message || 'Failed to run Unattended Auto-Approval Bot.',
    });
  }
};

export const getAdminPlans = async (_req, res) => {
  try {
    const plans = await adminService.getAdminPlansService();
    return res.status(200).json({ success: true, data: plans, plans });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch subscription plans.',
    });
  }
};

export const updateAdminPlan = async (req, res) => {
  try {
    const updated = await adminService.updateAdminPlanService(req.params.id, req.body || {});
    return res.status(200).json({
      success: true,
      message: `Updated plan "${updated.name}".`,
      data: updated,
      plan: updated,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to update subscription plan.',
    });
  }
};

/**
 * Controller: Fetch Authenticated Administrator Profile
 * @route GET /api/v1/admin/me
 */
export const getAdminMe = async (req, res) => {
  try {
    const result = await adminService.getAdminMeService(req.user || null);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch admin profile.',
    });
  }
};

/**
 * Controller: Fetch Live Database Overview Metrics & Persistent Audit Logs
 * @route GET /api/v1/admin/overview
 */
export const getAdminOverview = async (_req, res) => {
  try {
    const [enquiriesCount, rawLogs] = await Promise.all([
      autoBotService.getLiveEnquiriesCount(),
      autoBotService.getBotAuditLogs(100),
    ]);
    const auditLogs = rawLogs.map((log) => {
      const actorCheck = Array.isArray(log.checks)
        ? log.checks.find((c) => c?.check === 'actor')
        : null;
      return {
        id: log.id,
        date: log.createdAt
          ? new Date(log.createdAt).toLocaleString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })
          : '',
        admin: actorCheck?.label || (String(log.id || '').startsWith('BOT_') ? 'Auto-Approval Bot' : 'Administrator'),
        action: log.entityName || `${log.entityType || 'System'} ${log.decision || ''}`.trim(),
        details: log.reason || '',
        createdAt: log.createdAt,
      };
    });
    return res.status(200).json({
      success: true,
      enquiriesCount,
      auditLogs,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: err.message || 'Failed to load database overview.',
    });
  }
};

/**
 * Controller: Persist an Admin Action into public.bot_audit_logs
 * @route POST /api/v1/admin/audit-logs
 */
export const createAdminAuditLog = async (req, res) => {
  try {
    const { action, details, entityId, entityType } = req.body || {};
    const adminEmail = req.user?.email || 'Administrator';
    const created = await autoBotService.recordAdminAuditLog({
      entityType: entityType || 'ADMIN_ACTION',
      entityId: entityId || '',
      entityName: String(action || 'System Event').trim(),
      decision: 'LOGGED',
      reason: String(details || '').trim(),
      adminEmail,
    });
    return res.status(201).json({
      success: true,
      log: {
        id: created.id,
        date: new Date(created.createdAt).toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        admin: adminEmail,
        action: created.entityName,
        details: created.reason,
        createdAt: created.createdAt,
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: err.message || 'Failed to persist audit log.',
    });
  }
};

/**
 * Controller: Read-only Admin Chat Logs / Enquiries Inspector
 * @route GET /api/v1/admin/enquiries
 */
export const getAllEnquiries = async (req, res) => {
  try {
    const data = await enquiryRepository.findAllForAdmin();
    return res.status(200).json({
      success: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error('[ADMIN ENQUIRIES ERROR]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch enquiries.',
    });
  }
};

/**
 * Controller: Change Password for Authenticated Administrator
 * @route PUT /api/v1/admin/change-password
 */
export const adminChangePassword = async (req, res) => {
  try {
    const result = await adminService.adminChangePasswordService({
      authUser: req.user || null,
      email: req.body?.email,
      currentPassword: req.body?.currentPassword,
      newPassword: req.body?.newPassword,
    });
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to update admin password.',
    });
  }
};
