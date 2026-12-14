// Delivery and billing addresses, checked the same way in the browser and on the server.
export type Address = { full_name: string; phone: string; line1: string; line2: string | null; city: string; state: string; pincode: string; country: 'IN' };
export type AddressInput = Partial<Record<Exclude<keyof Address, 'country'>, string>>;

export const STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];

// Couriers (Vichare) accept only plain English text, so addresses are kept to English letters, numbers and common punctuation.
// Phone keyboards' curly quotes and long dashes are straightened first rather than refused.
const straighten = (s: string) => s.replace(/[\u2018\u2019\u201A\u2032]/g, "'").replace(/[\u201C\u201D\u201E\u2033]/g, '"').replace(/[\u2010-\u2015]/g, '-').replace(/\s+/g, ' ').trim();
const ENGLISH = /^[A-Za-z0-9 .,'"\/#&()\-:;+@]*$/;

export const cleanPhone = (s: unknown) => String(s ?? '').replace(/\D/g, '').slice(-10);
export const validPhone = (s: string) => /^[6-9]\d{9}$/.test(s);
export const validEmail = (s: string) => s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export function checkAddress(raw: AddressInput): { address: Address; error?: undefined } | { error: string } {
  const v = (k: keyof AddressInput) => straighten(String(raw?.[k] ?? ''));
  const a: Address = { full_name: v('full_name'), phone: cleanPhone(raw?.phone), line1: v('line1'), line2: v('line2') || null, city: v('city'), state: v('state'), pincode: v('pincode'), country: 'IN' };
  if (a.full_name.length < 2) return { error: 'Enter the full name for delivery.' };
  if (!validPhone(a.phone)) return { error: 'Enter a 10 digit Indian mobile number.' };
  if (a.line1.length < 3) return { error: 'Enter the house number and street.' };
  if (a.city.length < 2) return { error: 'Enter the city.' };
  if (a.full_name.length > 80 || a.city.length > 60 || a.line1.length > 120 || (a.line2 ?? '').length > 120) return { error: 'The address is too long. Keep each line under 120 letters.' };
  if (![a.full_name, a.line1, a.line2 ?? '', a.city].every((x) => ENGLISH.test(x))) return { error: 'Please write the name and address in English letters (A to Z) and numbers.' };
  if (!/^[1-9]\d{5}$/.test(a.pincode)) return { error: 'Enter a 6 digit PIN code.' };
  if (!STATES.includes(a.state)) return { error: 'Choose the state.' };
  return { address: a };
}
