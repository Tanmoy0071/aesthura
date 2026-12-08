import Link from 'next/link';
import Header from '@/components/Header';
import AuthForm from '@/components/AuthForm';
import { login } from '@/app/auth/actions';

export const metadata = { title: 'Sign in | Aesthura' };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <>
      <Header home={false} />
      <main className="pg pg--narrow">
        <h1 className="pg__h">Sign in</h1>
        {error === 'link' && <p className="form__msg form__msg--err">That link has expired or was already used. Sign in, or ask for a new one.</p>}
        <AuthForm action={login} submit="Sign in" next={next} fields={[
          { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', inputMode: 'email' },
          { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
        ]} />
        <p className="pg__alt"><Link href="/forgot">Forgot your password?</Link></p>
        <p className="pg__alt">New to Aesthura? <Link href={`/signup${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Create an account</Link></p>
      </main>
    </>
  );
}
