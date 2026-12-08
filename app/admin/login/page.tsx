import Header from '@/components/Header';
import AuthForm from '@/components/AuthForm';
import { adminLogin } from '@/app/admin/actions';

export const metadata = { title: 'Admin sign in | Aesthura', robots: { index: false } };

export default function AdminLogin() {
  return (
    <>
      <Header home={false} />
      <main className="pg pg--narrow">
        <h1 className="pg__h">Admin sign in</h1>
        <AuthForm action={adminLogin} submit="Sign in" fields={[
          { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', inputMode: 'email' },
          { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
        ]} />
      </main>
    </>
  );
}
