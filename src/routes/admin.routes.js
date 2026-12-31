import { Router } from 'express';
import {
  adminLogin,
  getAdminMe,
  getAdminOverview,
  createAdminAuditLog,
  adminChangePassword,
  getAllBuyers,
  updateBuyer,
  getAllSellers,
  updateSeller,
  resolveSellerCategoryRequest,
  approveSellerCategoryUnlockRequest,
  resolveBuyerCategoryRequest,
  getAllPayments,
  getAdminSettings,
  updateAdminSettings,
  runAdminAutoBot,
  getAdminPlans,
  updateAdminPlan,
  getAllEnquiries,
} from '../controllers/admin.controller.js';
import { getUserDocuments, viewDocument } from '../controllers/document.controller.js';
import { adminLoginRateLimiter, uploadRateLimiter } from '../middleware/rateLimiter.js';
import { verifyAdmin } from '../middleware/auth.middleware.js';
import { upload } from '../middleware/upload.middleware.js';
// Add to imports at top of src/routes/admin.routes.js
import {
  getAllCategoriesAdmin,
  createCategory,
  updateCategory,
  toggleCategoryStatus,
  uploadCategoryImage,
  deleteCategory,
} from '../controllers/category.controller.js';


const router = Router();

// Route: Administrator Login
// Rate Limited: 5 attempts per 15 minutes per IP
// Endpoints: POST /api/v1/admin/login & POST /api/admin/login
router.post('/login', adminLoginRateLimiter, adminLogin);

// Strictly enforce Administrator JWT on all Admin Portal endpoints below
router.use(verifyAdmin);

// Route: Fetch Authenticated Administrator Profile from public.admin_users
// Endpoints: GET /api/v1/admin/me & GET /api/admin/me
router.get('/me', getAdminMe);

// Route: Live DB Overview (enquiries count + persistent audit logs)
router.get('/overview', getAdminOverview);
router.post('/audit-logs', createAdminAuditLog);

// Route: Administrator Change Password
// Endpoints: PUT /api/v1/admin/change-password & PUT /api/admin/change-password
router.put('/change-password', adminChangePassword);
router.post('/change-password', adminChangePassword);

// Route: Get All Buyers for Admin Portal
// Endpoints: GET /api/v1/admin/buyers & GET /api/admin/buyers
router.get('/buyers', getAllBuyers);

// Route: Update Buyer Profile / Status
// Endpoints: PATCH /api/v1/admin/buyers/:id & PUT /api/v1/admin/buyers/:id
router.patch('/buyers/:id', updateBuyer);
router.put('/buyers/:id', updateBuyer);

// Route: Get All Sellers for Admin Portal
// Endpoints: GET /api/v1/admin/sellers & GET /api/admin/sellers
router.get('/sellers', getAllSellers);

// Route: Update Seller Profile / Status
// Endpoints: PATCH /api/v1/admin/sellers/:id & PUT /api/v1/admin/sellers/:id
router.patch('/sellers/:id', updateSeller);
router.put('/sellers/:id', updateSeller);

// Route: Resolve Custom "Other" Classification Request for Seller
// Endpoint: POST /api/v1/admin/sellers/:id/category-request/resolve
router.post('/sellers/:id/category-request/resolve', resolveSellerCategoryRequest);

// Route: Final Approval/Rejection for Seller Category Unlock Request (unlocks payment)
// Endpoint: POST /api/v1/admin/sellers/:id/category-unlock/:requestId/approve
router.post('/sellers/:id/category-unlock/:requestId/approve', approveSellerCategoryUnlockRequest);

// Route: Resolve Custom "Other" Classification Request for Buyer
// Endpoint: POST /api/v1/admin/buyers/:id/category-request/resolve
router.post('/buyers/:id/category-request/resolve', resolveBuyerCategoryRequest);

// Route: Fetch user-wise uploaded documents for a seller from user_documents bucket
// Endpoints: GET /api/v1/admin/sellers/:userId/documents & GET /api/admin/sellers/:userId/documents
router.get('/sellers/:userId/documents', getUserDocuments);

// Route: Admin-scoped document stream preview (eliminates Referer-based token switching — H-04)
// Endpoint: GET /api/v1/admin/documents/:id/view
router.get('/documents/:id/view', viewDocument);

// Route: Get All Payments / Transactions for Admin Portal
router.get('/payments', getAllPayments);

// Route: Read-only Chat Logs & Enquiries Audit (strictly verifyAdmin protected)
router.get('/enquiries', getAllEnquiries);

// Route: Platform Governance Settings & Unattended Auto-Approval Bot
router.get('/settings', getAdminSettings);
router.put('/settings', updateAdminSettings);
router.post('/bot/run', runAdminAutoBot);


// Route: Admin Membership Plans & Pricing Management
router.get('/plans', getAdminPlans);
router.put('/plans/:id', updateAdminPlan);
router.patch('/plans/:id', updateAdminPlan);

// Add before export default router;
// Route: Admin Category & Dynamic Form Schema Management
router.get('/categories', getAllCategoriesAdmin);
router.post('/categories/upload-image', uploadRateLimiter, upload.single('file'), uploadCategoryImage);
router.post('/categories', createCategory);
router.put('/categories/:id', updateCategory);
router.patch('/categories/:id/status', toggleCategoryStatus);
router.delete('/categories/:id', deleteCategory);

export default router;
