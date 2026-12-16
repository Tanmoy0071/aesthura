import Image from 'next/image';
import Link from 'next/link';
import Header, { X, Arrow } from '@/components/Header';
import RunwayEngine from '@/components/RunwayEngine';
import { BRAND, TEE_PIN, FIG_AR, DEFAULT_SIZE, money, nn } from '@/lib/data';
import { getCatalog } from '@/lib/catalog';

export const revalidate = 60; // stock refreshes every minute; admin saves refresh it at once

export default async function Page() {
  const { tees: TEES, looks: LOOKS } = await getCatalog();
  const engineData = {
    looks: LOOKS.map((l) => ({ id: l.id, title: l.title, aura: l.aura, tee: l.tee, photo: l.photo })),
    tees: Object.fromEntries(Object.values(TEES).map((t) => [t.id, { name: t.name, price: t.price, img: t.photos[0] ?? '' }])),
    pin: TEE_PIN,
    ar: FIG_AR,
  };
  return (
    <>
      <a className="skip" href="#runway">Skip to the runway</a>
      <Header />

      <main id="main">
        <section className="rw" id="runway" aria-labelledby="rw-title" style={{ '--aura': LOOKS[0]?.aura } as React.CSSProperties}>
          <div className="rw__left">
            <div className="rw__head">
              <h1 id="rw-title" className="rw__h1">Try the look.</h1>
              <p className="rw__intro">Every look on a loop. Open a look and tap the pin to shop the tee.</p>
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
                        <div className="rw__look-row">
                          <h2 className="rw__look-title">{l.title}</h2>
                          {t.chart && <button className="rw__chart" type="button" data-dialog={`size-${t.id}`}>Size chart</button>}
                        </div>
                        <p className="rw__look-note">{l.styled}</p>
                      </div>
                      <div className="card" data-card={t.id}>
                        <div className="tee">
                          <div className="tee__track" data-track tabIndex={t.photos.length > 1 ? 0 : -1} role="group" aria-label={`${t.name} photos`}>
                            {t.photos.map((src, k) => (
                              <Image key={`${k}-${src}`} className="tee__img" src={src} alt={`${t.name}, photo ${k + 1} of ${t.photos.length}`} width={768} height={960}
                                sizes="(max-width: 749px) 100vw, 340px" loading={k === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 && k === 0 ? 'high' : 'auto'} />
                            ))}
                          </div>
                          <span className="card__n">1</span>
                          {t.isNew && <span className="tag">New</span>}
                          {t.photos.length > 1 && (
                            <>
                              <button className="tee__nav tee__nav--prev" type="button" data-gal="-1" aria-label="Previous photo" disabled><Arrow back /></button>
                              <button className="tee__nav tee__nav--next" type="button" data-gal="1" aria-label="Next photo"><Arrow /></button>
                              <span className="tee__count" data-gal-count aria-live="polite">1 / {t.photos.length}</span>
                            </>
                          )}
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
                      <div className="rw__buy">
                        <button className="btn btn--ink btn--wide" type="button" data-buy={i}><span>Buy now</span><Arrow /></button>
                        <button className="btn btn--line btn--wide" type="button" data-add={i}><span>Add to bag</span></button>
                      </div>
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
        <p className="ab__lead">Aesthura makes tees. The runway shows each one styled on a model, turning on a loop.</p>
        <p className="ab__p">The denim and shoes on the runway are styling only. The tees are the pieces you can buy. Add your delivery address and pay with Razorpay. No account needed.</p>
      </dialog>

      {Object.values(TEES).filter((t) => t.chart).map((t) => (
        <dialog key={t.id} className="sheet sheet--chart" id={`size-${t.id}`} aria-labelledby={`size-h-${t.id}`}>
          <div className="sheet__head">
            <h2 id={`size-h-${t.id}`}>Size chart</h2>
            <button className="rw__close" type="button" data-close aria-label="Close size chart"><X /></button>
          </div>
          <p className="sheet__note">{t.name}</p>
          <table className="chart">
            <thead><tr><th scope="col">Size</th><th scope="col">Chest</th><th scope="col">Length</th></tr></thead>
            <tbody>{t.chart!.rows.map((r) => <tr key={r.size}><th scope="row">{r.size}</th><td>{r.chest}&quot;</td><td>{r.length}&quot;</td></tr>)}</tbody>
          </table>
          {t.chart!.note && <p className="chart__note">{t.chart!.note}</p>}
          <p className="chart__note">All measurements are in inches.</p>
        </dialog>
      ))}

      <div className="toast" role="status" data-toast />
      <RunwayEngine data={engineData} />
    </>
  );
}
