import Link from 'next/link';
import Header from '@/components/Header';
import AuthForm from '@/components/AuthForm';
import { forgot } from '@/app/auth/actions';

export const metadata = { title: 'Reset password | Aesthura' };

export default function Forgot() {
  return (
    <>
      <Header home={false} />
      <main className="pg pg--narrow">
        <h1 className="pg__h">Reset your password</h1>
        <AuthForm action={forgot} submit="Send reset link" fields={[{ name: 'email', label: 'Email', type: 'email', autoComplete: 'email', inputMode: 'email' }]} />
        <p className="pg__alt"><Link href="/login">Back to sign in</Link></p>
      </main>
    </>
  );
}
