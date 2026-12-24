import * as authService from '../services/auth.service.js';

const formatAuthErrorMessage = (err, fallback) => {
  const raw = String(err?.message || '');
  const isInternalDbOr500 =
    !err?.statusCode || err.statusCode >= 500 || /^Failed query:/i.test(raw);
  if (isInternalDbOr500) {
    const causeDetail = err?.cause?.message || err?.cause || '';
    console.error('[AUTH DB/SERVER ERROR]', raw, causeDetail ? `| Cause: ${causeDetail}` : '');
    return 'Temporary database connection issue. Please try again.';
  }
  return raw || fallback;
};

/**
 * Controller: Register User & Dispatch Verification OTP
 * @route   POST /api/auth/register
 */
export const register = async (req, res, next) => {
  try {
    const result = await authService.registerUserService(req.body);
    return res.status(201).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: formatAuthErrorMessage(err, 'Registration failed.'),
    });
  }
};

/**
 * Controller: Verify 6-Digit Email OTP to Activate Account & Save to Supabase
 * @route   POST /api/auth/email/verify
 */
export const verifyEmailOtp = async (req, res, next) => {
  try {
    const result = await authService.verifyEmailOtpService(req.body);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: formatAuthErrorMessage(err, 'OTP verification failed.'),
      ...(err.code && { code: err.code }),
      ...(err.locked !== undefined && { locked: err.locked }),
      ...(err.remainingHours !== undefined && { remainingHours: err.remainingHours }),
      ...(err.remainingMinutes !== undefined && { remainingMinutes: err.remainingMinutes }),
      ...(err.remainingAttempts !== undefined && { remainingAttempts: err.remainingAttempts }),
    });
  }
};

/**
 * Controller: Resend 6-Digit Email OTP
 * @route   POST /api/auth/email/resend
 */
export const resendEmailOtp = async (req, res, next) => {
  try {
    const result = await authService.resendEmailOtpService(req.body);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: formatAuthErrorMessage(err, 'Resending verification code failed.'),
      ...(err.code && { code: err.code }),
      ...(err.locked !== undefined && { locked: err.locked }),
      ...(err.remainingHours !== undefined && { remainingHours: err.remainingHours }),
      ...(err.remainingMinutes !== undefined && { remainingMinutes: err.remainingMinutes }),
    });
  }
};

/**
 * Controller: User Login (Checks Supabase Database & Credentials)
 * @route   POST /api/auth/login
 */
export const login = async (req, res, next) => {
  try {
    const result = await authService.loginUserService(req.body);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: formatAuthErrorMessage(err, 'Login failed.'),
      ...(err.code && { code: err.code }),
      ...(err.sellerStatus && { sellerStatus: err.sellerStatus }),
    });
  }
};

/**
 * Controller: Change Password for Authenticated User
 * @route POST|PUT /api/auth/change-password & /api/v1/seller/change-password
 */
export const changePassword = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const result = await authService.changePasswordService({
      userId,
      currentPassword: req.body?.currentPassword,
      newPassword: req.body?.newPassword,
      confirmPassword: req.body?.confirmPassword,
    });

    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: formatAuthErrorMessage(err, 'Failed to update password.'),
    });
  }
};

/**
 * Controller: Forgot Password - Send 6-Digit Reset Code to Email
 * @route   POST /api/auth/forgot-password
 */
export const forgotPassword = async (req, res) => {
  try {
    const result = await authService.forgotPasswordService(req.body);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: formatAuthErrorMessage(err, 'Failed to send password reset code.'),
      ...(err.code && { code: err.code }),
      ...(err.locked !== undefined && { locked: err.locked }),
      ...(err.remainingHours !== undefined && { remainingHours: err.remainingHours }),
      ...(err.remainingMinutes !== undefined && { remainingMinutes: err.remainingMinutes }),
    });
  }
};

/**
 * Controller: Verify 6-Digit Password Reset Code
 * @route   POST /api/auth/verify-reset-code
 */
export const verifyResetCode = async (req, res) => {
  try {
    const result = await authService.verifyResetCodeService(req.body);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: formatAuthErrorMessage(err, 'Failed to verify reset code.'),
      ...(err.code && { code: err.code }),
      ...(err.locked !== undefined && { locked: err.locked }),
      ...(err.remainingHours !== undefined && { remainingHours: err.remainingHours }),
      ...(err.remainingMinutes !== undefined && { remainingMinutes: err.remainingMinutes }),
      ...(err.remainingAttempts !== undefined && { remainingAttempts: err.remainingAttempts }),
    });
  }
};

/**
 * Controller: Reset Password with 6-Digit Email Code
 * @route   POST /api/auth/reset-password
 */
export const resetPassword = async (req, res) => {
  try {
    const result = await authService.resetPasswordService(req.body);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: formatAuthErrorMessage(err, 'Failed to reset password.'),
      ...(err.code && { code: err.code }),
      ...(err.locked !== undefined && { locked: err.locked }),
      ...(err.remainingHours !== undefined && { remainingHours: err.remainingHours }),
      ...(err.remainingMinutes !== undefined && { remainingMinutes: err.remainingMinutes }),
      ...(err.remainingAttempts !== undefined && { remainingAttempts: err.remainingAttempts }),
    });
  }
};
