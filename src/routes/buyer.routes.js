import { Router } from 'express';
import { verifyToken, verifyAdmin } from '../middleware/auth.middleware.js';
import {
  getMarketplace,
  getBuyerAccess,
  getSavedProducts,
  toggleSavedProduct,
  getBuyerProfile,
  updateBuyerProfile,
  confirmMoqUpgrade,
  recordQuantityAccess,
  unlockSellerAccess,
} from '../controllers/buyer.controller.js';
import { getBuyerEnquiries } from '../controllers/enquiry.controller.js';
import { getAllBuyers } from '../controllers/admin.controller.js';

const router = Router();

// Protected Buyer Marketplace
router.get('/marketplace', verifyToken, getMarketplace);

// Buyer Access & Seller Slots
router.get('/access', verifyToken, getBuyerAccess);
router.post('/sellers/unlock', verifyToken, unlockSellerAccess);
router.post('/moq-tier/confirm', verifyToken, confirmMoqUpgrade);
router.post('/quantity-access', verifyToken, recordQuantityAccess);

// Buyer Saved Products
router.get('/saved', verifyToken, getSavedProducts);
router.post('/saved/toggle', verifyToken, toggleSavedProduct);

// Buyer Profile
router.get('/profile', verifyToken, getBuyerProfile);
router.put('/profile', verifyToken, updateBuyerProfile);

// Buyer Enquiries
router.get('/enquiries', verifyToken, getBuyerEnquiries);

// All Buyers Query (strictly Admin JWT protected)
router.get('/all', verifyAdmin, getAllBuyers);
router.get('/buyers', verifyAdmin, getAllBuyers);

export default router;
