import Link from 'next/link';
import Header from '@/components/Header';
import AuthForm from '@/components/AuthForm';
import { adminPassword } from '@/app/admin/actions';
import { requireAdmin } from '@/lib/admin';

export const metadata = { title: 'New admin password | Aesthura', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function AdminPassword() {
  await requireAdmin();
  return (
    <>
      <Header home={false} />
      <main className="pg pg--narrow">
        <h1 className="pg__h">Set a new password</h1>
        <AuthForm action={adminPassword} submit="Save password" fields={[{ name: 'password', label: 'New password', type: 'password', autoComplete: 'new-password', hint: 'At least 8 characters' }]} />
        <p className="pg__alt"><Link href="/admin">Back to products</Link></p>
      </main>
    </>
  );
}
