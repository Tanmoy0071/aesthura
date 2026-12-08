import Link from 'next/link';
import Header from '@/components/Header';
import AuthForm from '@/components/AuthForm';
import { signup } from '@/app/auth/actions';

export const metadata = { title: 'Create an account | Aesthura' };

export default async function Signup({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <>
      <Header home={false} />
      <main className="pg pg--narrow">
        <h1 className="pg__h">Create an account</h1>
        <AuthForm action={signup} submit="Create account" next={next} fields={[
          { name: 'full_name', label: 'Full name', autoComplete: 'name' },
          { name: 'phone', label: 'Mobile number', type: 'tel', autoComplete: 'tel-national', inputMode: 'tel', hint: '10 digits, used for delivery updates' },
          { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', inputMode: 'email' },
          { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password', hint: 'At least 8 characters' },
        ]} />
        <p className="pg__alt">Already have an account? <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Sign in</Link></p>
      </main>
    </>
  );
}
