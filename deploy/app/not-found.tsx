import Link from 'next/link';
import Header, { Arrow } from '@/components/Header';

export const metadata = { title: 'Off the runway | Aesthura', robots: { index: false } };

export default function NotFound() {
  return (
    <>
      <Header home={false} />
      <main className="nf">
        <p className="nf__n" aria-hidden="true">404</p>
        <h1 className="rw__h1">This look walked off.</h1>
        <p className="rw__intro">The page you wanted is not on the runway. Both tees are still there.</p>
        <Link className="btn btn--ink" href="/"><span>Back to the runway</span><Arrow /></Link>
      </main>
    </>
  );
}
