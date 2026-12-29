/**
 * Universal Request Logger Middleware
 * Displays incoming client IP, origin, route, and response code in terminal
 */
export const requestLogger = (req, res, next) => {
  const startTime = Date.now();
  const origin = req.headers.origin || 'Direct (No Origin)';
  const method = req.method;
  const url = req.originalUrl || req.url;

  // Extract client remote IP address
  const clientIp =
    req.headers['x-forwarded-for']?.split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    req.ip ||
    'Unknown IP';

  // Log incoming request
  console.log(`\n[REQUEST] ${method} ${url}`);
  console.log(`   Client IP: ${clientIp}`);
  console.log(`   Origin:    ${origin}`);

  if (process.env.NODE_ENV !== 'production' && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
    if (req.body && Object.keys(req.body).length > 0) {
      const sensitiveKeys = new Set([
        'password', 'confirmPassword', 'currentPassword', 'newPassword',
        'otp', 'cleanOtp', 'accountNumber', 'ifscCode', 'gstin',
        'panNumber', 'pan', 'aadhaarNumber', 'aadhaar', 'pin',
        'mobile', 'phone', 'email', 'authorization',
        'razorpay_signature', 'signature', 'razorpay_payment_id', 'paymentId', 'token',
      ]);

      const redactRecursive = (obj, depth = 0) => {
        if (!obj || typeof obj !== 'object' || depth > 4) return obj;
        if (Array.isArray(obj)) return obj.map((item) => redactRecursive(item, depth + 1));
        const out = {};
        for (const [key, value] of Object.entries(obj)) {
          out[key] = sensitiveKeys.has(key) || sensitiveKeys.has(key.toLowerCase())
            ? '********'
            : redactRecursive(value, depth + 1);
        }
        return out;
      };

      console.log(`   Payload:   ${JSON.stringify(redactRecursive(req.body))}`);
    }
  }

  // Log response when completed
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const statusCode = res.statusCode;
    const statusLabel = statusCode >= 400 ? 'FAILED' : 'SUCCESS';

    console.log(`[RESPONSE] [${statusLabel}] ${method} ${url} -> ${statusCode} (${duration}ms)`);
    console.log(`--------------------------------------------------`);
  });

  next();
};
