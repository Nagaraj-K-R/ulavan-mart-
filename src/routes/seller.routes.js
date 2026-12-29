import { Router } from 'express';
import { verifyToken, verifyAdmin } from '../middleware/auth.middleware.js';
import { otpRateLimiter } from '../middleware/rateLimiter.js';
import { changePassword } from '../controllers/auth.controller.js';

import {
  getDashboard,
  getSellerProfile,
  updateSellerProfile,
  getUnlockedCategories,
  getSellerNotifications,
  markSellerNotificationsRead,
  sendSellerPhoneOtp,
  verifySellerPhoneOtp,
  getSellerCategoryUnlockRequests,
  createSellerCategoryUnlockRequest,
  submitSellerCategoryUnlockDetails,
} from '../controllers/seller.controller.js';
import { getSellerEnquiries } from '../controllers/enquiry.controller.js';


import { getAllSellers } from '../controllers/admin.controller.js';


const router = Router();

// Route: Protected Seller Dashboard
// Endpoints: GET /api/v1/seller/dashboard & GET /api/seller/dashboard
router.get('/dashboard', verifyToken, getDashboard);


// Route: Protected Seller Profile (Fetch & Update)
// Endpoints: GET /api/v1/seller/profile & PUT /api/v1/seller/profile
router.get('/profile', verifyToken, getSellerProfile);
router.put('/profile', verifyToken, updateSellerProfile);

// Route: Fetch Seller's Paid / Unlocked Categories
// Endpoints: GET /api/v1/seller/unlocked-categories & GET /api/seller/unlocked-categories
router.get('/unlocked-categories', verifyToken, getUnlockedCategories);

// Route: Seller Category Unlock & "Other" Custom Classification Requests (DB-backed)
router.get('/category-unlock/requests', verifyToken, getSellerCategoryUnlockRequests);
router.post('/category-unlock/request', verifyToken, createSellerCategoryUnlockRequest);
router.post('/category-unlock/:requestId/submit', verifyToken, submitSellerCategoryUnlockDetails);

// Route: Fetch Buyer Enquiries received by Seller
// Endpoints: GET /api/v1/seller/enquiries & GET /api/seller/enquiries
router.get('/enquiries', verifyToken, getSellerEnquiries);

// Route: Seller Notifications & Read State
router.get('/notifications', verifyToken, getSellerNotifications);
router.patch('/notifications/read', verifyToken, markSellerNotificationsRead);

// Route: Seller Mobile Number SMS OTP Verification (2Factor.in)
router.post('/mobile/send-otp', verifyToken, otpRateLimiter, sendSellerPhoneOtp);
router.post('/mobile/verify-otp', verifyToken, otpRateLimiter, verifySellerPhoneOtp);

// Route: Change Seller Password
router.post('/change-password', verifyToken, changePassword);
router.put('/change-password', verifyToken, changePassword);

// Route: All Sellers Query (strictly Admin JWT protected)
// Endpoints: GET /api/v1/seller/all & GET /api/v1/seller/sellers
router.get('/all', verifyAdmin, getAllSellers);
router.get('/sellers', verifyAdmin, getAllSellers);


export default router;

