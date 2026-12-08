import Link from 'next/link';

export default function AdminNav({ at }: { at: 'products' | 'payments' | 'settings' }) {
  return (
    <nav className="adm__nav" aria-label="Admin">
      <Link href="/admin" aria-current={at === 'products' ? 'page' : undefined}>Products</Link>
      <Link href="/admin/payments" aria-current={at === 'payments' ? 'page' : undefined}>Payments</Link>
      <Link href="/admin/settings" aria-current={at === 'settings' ? 'page' : undefined}>Settings</Link>
    </nav>
  );
}
