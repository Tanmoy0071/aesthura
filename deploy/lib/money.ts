// ₹1,499 / ₹1,49,900 / ₹79.50: Indian digit grouping without relying on the runtime's locale data
export function inr(rupees: number) {
  const neg = rupees < 0, n = Math.abs(rupees);
  const [int, dec] = n.toFixed(2).split('.');
  const last3 = int.slice(-3), rest = int.slice(0, -3);
  const grouped = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3 : last3;
  return (neg ? '-₹' : '₹') + grouped + (dec === '00' ? '' : '.' + dec);
}
export const inrPaise = (paise: number) => inr(paise / 100);
