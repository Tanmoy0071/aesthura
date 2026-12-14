import Link from 'next/link';
import Header from '@/components/Header';
import AuthForm from '@/components/AuthForm';
import { adminLogin } from '@/app/admin/actions';

export const metadata = { title: 'Admin sign in | Aesthura', robots: { index: false } };

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <>
      <Header home={false} />
      <main className="pg pg--narrow">
        <h1 className="pg__h">Admin sign in</h1>
        {error === 'link' && <p className="form__msg form__msg--err">That link has expired or was already used. Ask for a new one.</p>}
        <AuthForm action={adminLogin} submit="Sign in" fields={[
          { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', inputMode: 'email' },
          { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
        ]} />
        <p className="pg__alt"><Link href="/admin/forgot">Forgot your password?</Link></p>
      </main>
    </>
  );
}
