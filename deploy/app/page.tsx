import Image from 'next/image';
import Link from 'next/link';
import Header, { X, Arrow } from '@/components/Header';
import RunwayEngine from '@/components/RunwayEngine';
import { BRAND, LOOKS, TEE_PIN, FIG_AR, DEFAULT_SIZE, money, nn } from '@/lib/data';
import { getCatalog } from '@/lib/catalog';

export const revalidate = 60; // prices and stock refresh from Supabase every minute

export default async function Page() {
  const { tees: TEES } = await getCatalog();
  const engineData = {
    looks: LOOKS.map((l) => ({ id: l.id, title: l.title, aura: l.aura, tee: l.tee, photo: l.photo })),
    tees: Object.fromEntries(Object.values(TEES).map((t) => [t.id, { name: t.name, price: t.price, img: t.photos.front }])),
    pin: TEE_PIN,
    ar: FIG_AR,
  };
  return (
    <>
      <a className="skip" href="#runway">Skip to the runway</a>
      <Header />

      <main id="main">
        <section className="rw" id="runway" aria-labelledby="rw-title" style={{ '--aura': LOOKS[0].aura } as React.CSSProperties}>
          <div className="rw__left">
            <div className="rw__head">
              <h1 id="rw-title" className="rw__h1">Try the look.</h1>
              <p className="rw__intro">Two tees, two looks on a loop. Open a look and tap the pin to shop the tee.</p>
            </div>

            <div className="rw__stage" data-stage aria-roledescription="carousel" aria-label="Runway looks">
              <div className="rw__floor" aria-hidden="true" />
              <div className="rw__aura" data-aura aria-hidden="true" />
              <div className="rw__actors" data-actors>
                {LOOKS.map((l, i) => (
                  <button key={l.id} className="rw__body" type="button" data-body data-a={i}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- cut-out model photo, placed by the runway engine */}
                    <img src={l.photo} alt="" width={900} height={1500} draggable={false} fetchPriority={i === 0 ? 'high' : 'auto'} />
                    <span className="sr">Look {nn(i)}, {l.title}</span>
                  </button>
                ))}
              </div>
              <p className="sr" aria-live="polite" data-live />
              <p className="rw__drag" aria-hidden="true">Drag to turn</p>
            </div>

            <div className="rw__controls">
              <button className="rw__icon" type="button" data-prev aria-label="Previous look"><Arrow back /></button>
              <ol className="rw__ticks">
                {LOOKS.map((l, i) => (
                  <li key={l.id}>
                    <button className="rw__tick" type="button" data-tick={i}>
                      <span className="sr">Look </span><span className="rw__bar"><i /></span>
                      <span className="rw__tn">{nn(i)}</span><span className="rw__tl">{l.title}</span>
                    </button>
                  </li>
                ))}
              </ol>
              <button className="rw__icon" type="button" data-auto aria-pressed="true" aria-label="Pause autoplay">
                <svg className="i-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12" /></svg>
                <svg className="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5-10-6.5Z" /></svg>
              </button>
              <button className="rw__icon" type="button" data-next aria-label="Next look"><Arrow /></button>
            </div>

            <div className="rw__lb" data-lb hidden role="region" aria-label="Look detail">
              <div className="rw__lb-top">
                <div><p className="rw__lb-n" data-lb-n>Look 01</p><h2 className="rw__lb-t" data-lb-t>Look</h2></div>
                <button className="rw__close" type="button" data-lb-close aria-label="Close look detail"><X /></button>
              </div>
              <div className="rw__lb-stage">
                <div className="rw__lb-fig" data-lb-fig>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img alt="" data-lb-img width={900} height={1500} />
                  <div className="rw__pins" data-pins />
                </div>
              </div>
              <p className="rw__lb-hint">Tap the dot to shop the tee</p>
            </div>
          </div>

          <aside className="rw__panel" aria-labelledby="panel-h">
            <div className="rw__panel-head"><h2 id="panel-h" className="rw__panel-h">In this look</h2><span className="rw__count">1 piece</span></div>
            <div className="rw__panel-body">
              {LOOKS.map((l, i) => {
                const t = TEES[l.tee];
                const def = t.out.includes(DEFAULT_SIZE) ? t.sizes.find((s) => !t.out.includes(s)) : DEFAULT_SIZE;
                return (
                  <div key={l.id} className="rw__look" data-panel={i} hidden={i > 0}>
                    <div className="rw__items">
                      <div className="rw__look-head">
                        <p className="rw__look-n">Look {nn(i)}</p>
                        <h2 className="rw__look-title">{l.title}</h2>
                        <p className="rw__look-note">{l.styled}</p>
                      </div>
                      <div className="card" data-card={t.id}>
                        <div className="tee" data-side="front">
                          <div className="tee__photos">
                            <Image className="tee__img tee__img--front" src={t.photos.front} alt={`${t.name}, front`} width={768} height={960} sizes="(max-width: 749px) 100vw, 340px" loading="eager" fetchPriority={i === 0 ? "high" : "auto"} />
                            <Image className="tee__img tee__img--back" src={t.photos.back} alt={`${t.name}, back`} width={768} height={960} sizes="(max-width: 749px) 100vw, 340px" loading="eager" />
                          </div>
                          <span className="card__n">1</span>
                          {t.isNew && <span className="tag">New</span>}
                          <div className="tee__sides" role="group" aria-label="Photo side">
                            <button type="button" data-side-btn="front" aria-pressed="true">Front</button>
                            <button type="button" data-side-btn="back" aria-pressed="false">Back</button>
                          </div>
                        </div>
                        <div className="card__info">
                          <p className="card__brand">{BRAND}</p>
                          <div className="card__line"><h3 className="card__name">{t.name}</h3><p className="card__price">{money(t.price)}</p></div>
                          <p className="card__copy">{t.copy}</p>
                        </div>
                        <fieldset className="card__pick">
                          <legend>Size</legend>
                          <div className="chips">
                            {t.sizes.map((s) => {
                              const off = t.out.includes(s);
                              return (
                                <label key={s} className={`chip${off ? ' is-out' : ''}`}>
                                  <input type="radio" name={`sz-${l.id}`} value={s} defaultChecked={s === def} disabled={off} />
                                  <span>{s}</span>{off && <span className="sr"> sold out</span>}
                                </label>
                              );
                            })}
                          </div>
                        </fieldset>
                      </div>
                    </div>
                    <div className="rw__bundle">
                      <div className="rw__bundle-top">
                        <div><p className="rw__bundle-h">{t.name}</p><p className="rw__bundle-s">Size <span data-size-label>{def}</span></p></div>
                        <p className="rw__bundle-p"><strong>{money(t.price)}</strong></p>
                      </div>
                      <button className="btn btn--ink btn--wide" type="button" data-add={i}><span>Add to bag</span><Arrow /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        </section>
      </main>

      <dialog className="sheet" id="bag" aria-labelledby="bag-h">
        <div className="sheet__head"><h2 id="bag-h">Your styling bag</h2><button className="rw__close" type="button" data-close aria-label="Close styling bag"><X /></button></div>
        <p className="sheet__note">Your bag stays on this device until you check out. Payment is handled securely by Razorpay.</p>
        <div className="bag__list" data-bag-list />
        <p className="bag__total" data-bag-total />
        <div className="sheet__actions">
          <Link className="btn btn--ink btn--wide" href="/checkout" data-checkout><span>Checkout</span><Arrow /></Link>
          <button className="btn btn--line btn--wide" type="button" data-clear>Clear the bag</button>
        </div>
      </dialog>

      <dialog className="sheet sheet--left" id="index" aria-labelledby="ix-h">
        <div className="sheet__head"><h2 id="ix-h">The looks</h2><button className="rw__close" type="button" data-close aria-label="Close looks"><X /></button></div>
        <ol className="ix">
          {LOOKS.map((l, i) => (
            <li key={l.id}>
              <button type="button" data-goto={i}>
                <span className="ix__dot" style={{ background: l.aura }} /><span className="ix__n">{nn(i)}</span>
                <span className="ix__t">{l.title}</span><span className="ix__p">{l.styled}</span>
              </button>
            </li>
          ))}
        </ol>
      </dialog>

      <dialog className="sheet sheet--left" id="about" aria-labelledby="ab-h">
        <div className="sheet__head"><h2 id="ab-h">About Aesthura</h2><button className="rw__close" type="button" data-close aria-label="Close about"><X /></button></div>
        <p className="ab__lead">Aesthura makes two tees, both in open mesh with a web print. The runway shows each one styled on a model, turning on a loop.</p>
        <p className="ab__p">The denim and shoes on the runway are styling only. The tees are the pieces you can buy. Sign in, add a delivery address and pay with Razorpay.</p>
      </dialog>

      <div className="toast" role="status" data-toast />
      <RunwayEngine data={engineData} />
    </>
  );
}
