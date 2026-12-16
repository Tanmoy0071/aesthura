import Link from 'next/link';

export default function AdminNav({ at }: { at: 'products' | 'runway' | 'payments' }) {
  return (
    <nav className="adm__nav" aria-label="Admin">
      <Link href="/admin" aria-current={at === 'products' ? 'page' : undefined}>Products</Link>
      <Link href="/admin/runway" aria-current={at === 'runway' ? 'page' : undefined}>Runway order</Link>
      <Link href="/admin/payments" aria-current={at === 'payments' ? 'page' : undefined}>Payments</Link>
    </nav>
  );
}
