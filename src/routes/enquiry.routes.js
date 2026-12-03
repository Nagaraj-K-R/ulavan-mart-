import { Router } from 'express';
import { verifyToken } from '../middleware/auth.middleware.js';
import {
  createEnquiry,
  getBuyerEnquiries,
  replyToEnquiry,
  updateEnquiryStatus,
} from '../controllers/enquiry.controller.js';

const router = Router();

router.post('/', verifyToken, createEnquiry);
router.get('/', verifyToken, getBuyerEnquiries);
router.post('/:id/messages', verifyToken, replyToEnquiry);
router.patch('/:id/status', verifyToken, updateEnquiryStatus);

export default router;
