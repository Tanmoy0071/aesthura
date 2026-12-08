import 'server-only';
import crypto from 'node:crypto';
import Razorpay from 'razorpay';

export function razorpay() {
  const key_id = process.env.RAZORPAY_KEY_ID, key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) throw new Error('Razorpay keys are not set');
  return new Razorpay({ key_id, key_secret });
}

const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// Checkout handler signature: HMAC_SHA256(order_id|payment_id, key_secret)
export function checkoutSignatureOk(orderId: string, paymentId: string, signature: string) {
  const want = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!).update(`${orderId}|${paymentId}`).digest('hex');
  return same(want, signature);
}

// Webhook signature: HMAC_SHA256(raw body, webhook secret)
export function webhookSignatureOk(body: string, signature: string | null) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  return same(crypto.createHmac('sha256', secret).update(body).digest('hex'), signature);
}
