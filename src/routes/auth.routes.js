import { Router } from 'express';
import {
  register,
  verifyEmailOtp,
  resendEmailOtp,
  login,
  changePassword,
  forgotPassword,
  verifyResetCode,
  resetPassword,
} from '../controllers/auth.controller.js';
import { verifyToken } from '../middleware/auth.middleware.js';
import {
  loginRateLimiter,
  registerRateLimiter,
  forgotPasswordRateLimiter,
  otpRateLimiter,
} from '../middleware/rateLimiter.js';

const router = Router();

// Route 1: Register User & Dispatch Verification OTP (Rate Limited: 10/hour/IP)
// Endpoints: POST /api/auth/register & POST /api/v1/auth/register
router.post('/register', registerRateLimiter, register);

// Route 2: Verify 6-Digit Email OTP to Activate Account & Save to Supabase
// Endpoints: POST /api/auth/email/verify & POST /api/v1/auth/email/verify
router.post('/email/verify', otpRateLimiter, verifyEmailOtp);
router.post('/verify', otpRateLimiter, verifyEmailOtp);

// Route 3: Resend Fresh 6-Digit Verification OTP (with 30s Cooldown)
// Endpoints: POST /api/auth/email/resend & POST /api/v1/auth/email/resend
router.post('/email/resend', otpRateLimiter, resendEmailOtp);
router.post('/resend', otpRateLimiter, resendEmailOtp);

// Route 4: User Login (Rate Limited: 5/min/IP)
// Endpoints: POST /api/auth/login & POST /api/v1/auth/login
router.post('/login', loginRateLimiter, login);

// Route 5: Change Password (Authenticated)
router.post('/change-password', verifyToken, changePassword);
router.put('/change-password', verifyToken, changePassword);

// Route 6: Forgot Password - Send 6-Digit Reset Code to Email
// Endpoints: POST /api/auth/forgot-password & POST /api/v1/auth/forgot-password
router.post('/forgot-password', forgotPasswordRateLimiter, forgotPassword);

// Route 7: Verify 6-Digit Password Reset Code
// Endpoints: POST /api/auth/verify-reset-code & POST /api/v1/auth/verify-reset-code
router.post('/verify-reset-code', otpRateLimiter, verifyResetCode);

// Route 8: Reset Password using 6-Digit Email Code
// Endpoints: POST /api/auth/reset-password & POST /api/v1/auth/reset-password
router.post('/reset-password', otpRateLimiter, resetPassword);

export default router;
