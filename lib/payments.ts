// Payment wording and rules shared by checkout, the account page and /admin/payments.
export const COD_CHARGE = 99; // rupees paid online at checkout on top of the price, the full price is paid on delivery; place_order in the database uses the same amount

export const MODE: Record<string, string> = { online: 'Paid online', cod: 'Cash on delivery', free: 'Free test order' };
export const KIND: Record<string, string> = { full: 'Full payment', advance: 'COD, paid online', balance: 'Paid on delivery', free: 'Free order' };
export const METHOD: Record<string, string> = { upi: 'UPI', card: 'Card', netbanking: 'Net banking', wallet: 'Wallet', emi: 'EMI', paylater: 'Pay later', cash: 'Cash', free: 'No charge' };
export const ORDER_STATUS: Record<string, string> = {
  pending: 'Awaiting payment', paid: 'Paid', cod_confirmed: 'COD confirmed, rest due on delivery', failed: 'Payment failed', cancelled: 'Cancelled', fulfilled: 'COD completed, fully paid', refunded: 'Refunded',
};
export const PAYMENT_STATUS: Record<string, string> = { created: 'Started', authorized: 'Authorized, not captured', captured: 'Received', failed: 'Failed', refunded: 'Refunded' };
export const label = (map: Record<string, string>, key?: string | null) => (key ? map[key] ?? key : 'Not known yet');

export const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }) : 'Not yet';
