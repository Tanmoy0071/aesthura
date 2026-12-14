import Link from 'next/link';

export default function Header({ home = true, at }: { home?: boolean; at?: 'orders' }) {
  return (
    <header className="hdr">
      <Link className="brand" href="/" aria-label="Aesthura, home">
        <span className="brand__mark" aria-hidden="true" />
        <span className="brand__word" aria-hidden="true">Aesthura</span>
      </Link>
      {!home && (
        <nav className="nav" aria-label="Main">
          <Link className="nav__a" href="/">Runway</Link>
          <Link className="nav__a" href="/orders" aria-current={at === 'orders' ? 'page' : undefined}>Orders</Link>
        </nav>
      )}
      {home && (
        <>
          <nav className="nav" aria-label="Main">
            <Link className="nav__a" href="/" aria-current="page">Runway</Link>
            <button className="nav__a" type="button" data-dialog="index">Looks</button>
            <button className="nav__a" type="button" data-dialog="about">About</button>
            <Link className="nav__a" href="/orders">Orders</Link>
          </nav>
          <button className="bagbtn" type="button" id="open-bag" aria-label="Open your styling bag">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 13H6L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>
            <span className="bagbtn__n" data-count>0</span>
          </button>
        </>
      )}
    </header>
  );
}

export const X = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>;
export const Arrow = ({ back = false }: { back?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={back ? 'M21 12H4m6-6-6 6 6 6' : 'M3 12h17m-6-6 6 6-6 6'} /></svg>
);
