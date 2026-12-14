import Link from 'next/link';
import Header from '@/components/Header';
import AuthForm from '@/components/AuthForm';
import { adminForgot } from '@/app/admin/actions';

export const metadata = { title: 'Reset admin password | Aesthura', robots: { index: false } };

export default function AdminForgot() {
  return (
    <>
      <Header home={false} />
      <main className="pg pg--narrow">
        <h1 className="pg__h">Reset admin password</h1>
        <AuthForm action={adminForgot} submit="Send reset link" fields={[{ name: 'email', label: 'Email', type: 'email', autoComplete: 'email', inputMode: 'email' }]} />
        <p className="pg__alt"><Link href="/admin/login">Back to admin sign in</Link></p>
      </main>
    </>
  );
}
