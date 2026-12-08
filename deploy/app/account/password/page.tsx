import Link from 'next/link';
import Header from '@/components/Header';
import AuthForm from '@/components/AuthForm';
import { updatePassword } from '@/app/auth/actions';

export const metadata = { title: 'New password | Aesthura' };

export default function NewPassword() {
  return (
    <>
      <Header home={false} />
      <main className="pg pg--narrow">
        <h1 className="pg__h">Set a new password</h1>
        <AuthForm action={updatePassword} submit="Save password" fields={[{ name: 'password', label: 'New password', type: 'password', autoComplete: 'new-password', hint: 'At least 8 characters' }]} />
        <p className="pg__alt"><Link href="/account">Back to your account</Link></p>
      </main>
    </>
  );
}
