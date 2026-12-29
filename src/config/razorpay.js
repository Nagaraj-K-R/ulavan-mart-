import Razorpay from 'razorpay';
import dotenv from 'dotenv';

dotenv.config();

const keyId = process.env.RAZORPAY_KEY_ID;
const keySecret = process.env.RAZORPAY_KEY_SECRET;

if (!keyId || !keySecret) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('[SECURITY FATAL] RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be set in production.');
  }
  console.warn('[RAZORPAY WARNING] Missing RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET in environment.');
} else {
  console.log(`[RAZORPAY] Initialized payment client with Key ID prefix: ${keyId.substring(0, 8)}...`);
}

export const razorpayClient = new Razorpay({
  key_id: keyId || 'rzp_test_dev_only',
  key_secret: keySecret || 'rzp_secret_dev_only',
});

/**
 * Returns the public Razorpay Key ID for client modal initialization
 * @returns {string}
 */
export const getRazorpayKeyId = () => {
  return process.env.RAZORPAY_KEY_ID || '';
};
