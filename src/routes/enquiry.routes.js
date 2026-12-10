import { Router } from 'express';
import { verifyToken } from '../middleware/auth.middleware.js';
import {
  createEnquiry,
  getBuyerEnquiries,
  replyToEnquiry,
  updateEnquiryStatus,
  updateReviewAccess,
} from '../controllers/enquiry.controller.js';

const router = Router();

router.post('/', verifyToken, createEnquiry);
router.get('/', verifyToken, getBuyerEnquiries);
router.post('/:id/messages', verifyToken, replyToEnquiry);
router.patch('/:id/status', verifyToken, updateEnquiryStatus);
router.patch('/:id/review-access', verifyToken, updateReviewAccess);

export default router;
