// Aesthura runway engine: the turning ring (desktop) or centred line-up (phone), the look detail with the tee pin,
// the panel, and a styling bag in localStorage. One clock: gsap.ticker. Returns a cleanup for React.
import { gsap as G } from 'gsap';
import { inr as money } from './money';

export type RunwayData = {
  looks: { id: string; title: string; aura: string; tee: string; photo: string }[];
  tees: Record<string, { name: string; price: number; img: string }>;
  pin: { x: number; y: number };
  ar: number;
};
type Body = { el: HTMLElement; a: number; look: number; blur: number };
type Entry = { id: string; size: string; qty: number };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const nn = (i: number) => String(i + 1).padStart(2, '0');
const X_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';

export function initRunway(D: RunwayData) {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ac = new AbortController(), sig = { signal: ac.signal };
  const on = (el: EventTarget | null, ev: string, fn: (e: any) => void) => el && el.addEventListener(ev, fn, sig);
  const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T;
  const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll(s)] as T[];
  const ctx = G.context(() => {});
  const timers: number[] = [];

  // ── toast ──
  const toastEl = $('[data-toast]');
  let toastT = 0;
  const toast = (msg: string) => { toastEl.textContent = msg; toastEl.classList.add('is-on'); clearTimeout(toastT); toastT = window.setTimeout(() => toastEl.classList.remove('is-on'), 2400); };

  // ── styling bag ──
  const KEY = 'aesthura-bag-v2';
  let bag: Entry[] = [];
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (Array.isArray(raw)) bag = raw.filter((e) => e && D.tees[e.id] && typeof e.size === 'string' && Number.isInteger(e.qty) && e.qty > 0 && e.qty < 21).slice(0, 40);
  } catch { bag = []; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(bag)); } catch { /* private mode */ } };
  const bagDlg = $<HTMLDialogElement>('#bag'), bagList = $('[data-bag-list]'), bagTotal = $('[data-bag-total]');
  const countEl = $('[data-count]'), bagBtn = $('#open-bag');
  const checkoutA = $<HTMLAnchorElement>('[data-checkout]'), clearBtn = $<HTMLButtonElement>('[data-clear]');
  const setCheckout = (on: boolean) => { checkoutA.setAttribute('aria-disabled', String(!on)); checkoutA.tabIndex = on ? 0 : -1; };

  function renderBag() {
    const n = bag.reduce((a, e) => a + e.qty, 0);
    countEl.textContent = String(n);
    bagBtn.setAttribute('aria-label', `Open your styling bag, ${n} item${n === 1 ? '' : 's'}`);
    bagList.replaceChildren();
    if (!bag.length) {
      const p = document.createElement('p'); p.className = 'bag__empty';
      p.textContent = 'Your bag is empty. Pick a size for a tee and add it.';
      bagList.append(p); bagTotal.textContent = ''; setCheckout(false); clearBtn.disabled = true; return;
    }
    let sum = 0;
    for (const e of bag) {
      const t = D.tees[e.id]; sum += t.price * e.qty;
      const row = document.createElement('div'); row.className = 'bag__row';
      const th = document.createElement('div'); th.className = 'bag__thumb';
      const img = document.createElement('img'); img.src = t.img; img.alt = ''; th.append(img);
      const info = document.createElement('div');
      const h = document.createElement('h3'); h.textContent = t.name;
      const m = document.createElement('p'); m.textContent = `Size ${e.size} · Qty ${e.qty} · ${money(t.price)}`;
      info.append(h, m);
      const rm = document.createElement('button'); rm.type = 'button'; rm.innerHTML = X_ICON;
      rm.setAttribute('aria-label', `Remove ${t.name}, size ${e.size}`);
      rm.addEventListener('click', () => { bag = bag.filter((x) => x !== e); save(); renderBag(); }, sig);
      row.append(th, info, rm); bagList.append(row);
    }
    bagTotal.textContent = `Subtotal ${money(sum)}`;
    setCheckout(true); clearBtn.disabled = false;
  }
  function addToBag(id: string, size: string) {
    const ex = bag.find((e) => e.id === id && e.size === size);
    if (ex) ex.qty = Math.min(20, ex.qty + 1); else bag.push({ id, size, qty: 1 });
    save(); renderBag();
    toast(`${D.tees[id].name}, size ${size}, added to your bag`);
    if (!RM) G.fromTo(countEl, { scale: 1.5 }, { scale: 1, duration: .6, ease: 'back.out(3)' });
  }
  on(checkoutA, 'click', (e: MouseEvent) => { if (!bag.length) e.preventDefault(); });
  on(clearBtn, 'click', () => { bag = []; save(); renderBag(); });

  // ── dialogs ──
  function openDialog(d: HTMLDialogElement) {
    try { d.showModal(); } catch { d.setAttribute('open', ''); }
    if (!RM) G.fromTo(d, { x: d.classList.contains('sheet--left') ? -40 : 40, opacity: 0 }, { x: 0, opacity: 1, duration: .55, ease: 'expo.out' });
  }
  on(bagBtn, 'click', () => { renderBag(); openDialog(bagDlg); });
  $$('[data-dialog]').forEach((b) => on(b, 'click', () => openDialog($<HTMLDialogElement>('#' + b.dataset.dialog))));
  $$<HTMLDialogElement>('dialog').forEach((d) => on(d, 'click', (e: MouseEvent) => {
    if ((e.target as Element).closest('[data-close]')) return d.close();
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
  }));

  // ── runway ──
  const rw = $('.rw'), stage = $('[data-stage]'), actors = $('[data-actors]'), aura = $('[data-aura]');
  const live = $('[data-live]'), ticks = $$('[data-tick]'), panels = $$('[data-panel]');
  const autoBtn = $('[data-auto]'), lb = $('[data-lb]'), lbFig = $('[data-lb-fig]'), lbImg = $<HTMLImageElement>('[data-lb-img]'), pinsEl = $('[data-pins]');
  const n = D.looks.length, SPEED = 5.5;

  // a ring needs at least eight bodies: clone the six looks
  const orig = $$('[data-body]', actors);
  const N = n * Math.ceil(8 / n);
  for (let a = n; a < N; a++) { const c = orig[a % n].cloneNode(true) as HTMLElement; c.dataset.a = String(a); c.dataset.clone = ''; actors.append(c); }
  const bodies: Body[] = $$('[data-body]', actors).map((el) => ({ el, a: +el.dataset.a!, look: +el.dataset.a! % n, blur: -1 }));

  const S = { cur: RM ? 0 : -1.2, target: 0, vel: 0, index: -1, mobile: false, W: 0, H: 0, mh: 0, bw: 0, unit: 1, dirty: true, playing: false, zoom: false, visible: true, hover: false };
  const wrapN = (v: number) => ((v % N) + N) % N;
  const rel = (a: number, c: number) => { let d = wrapN(a - c); if (d > N / 2) d -= N; return d; };

  function measure() {
    S.mobile = matchMedia('(max-width: 749px)').matches;
    const r = stage.getBoundingClientRect(); S.W = r.width; S.H = r.height;
    S.mh = S.mobile ? Math.max(220, S.H - 44) : Math.max(220, Math.round((S.H - 34 - 18) / 1.08));
    S.bw = S.mh * D.ar;
    stage.style.setProperty('--mh', S.mh + 'px');
    S.unit = S.mobile ? S.W * 0.44 : Math.max(120, S.W * 0.3);
    S.dirty = true;
  }
  function put(b: Body, x: number, bottom: number, scale: number, op: number, blur: number, z: number) {
    const hw = S.bw * scale / 2;
    if (x + hw < -8 || x - hw > S.W + 8) op = 0;
    const s = b.el.style;
    s.transform = `translate3d(${x.toFixed(2)}px,${(-bottom).toFixed(2)}px,0) translateX(-50%) scale(${scale.toFixed(4)})`;
    s.opacity = op.toFixed(3);
    s.zIndex = String(z);
    s.visibility = op < 0.01 ? 'hidden' : 'visible';
    s.pointerEvents = op < 0.5 ? 'none' : '';
    const bb = Math.round(blur * 4) / 4;
    if (bb !== b.blur) { b.blur = bb; s.filter = bb > 0.1 ? `blur(${bb}px)` : ''; }
  }
  function render() {
    const { W, H } = S;
    if (!W) return;
    if (!S.mobile) {
      // a ring seen from the front: perspective shrinks, lifts and blurs the far side
      const step = 2 * Math.PI / N, cx = W / 2, R = 0.6 * W, P = 1.7 * W, floor = H - 34, horizon = 0.38 * H;
      for (const b of bodies) {
        let phi = (b.a - S.cur) * step;
        phi -= 2 * Math.PI * Math.round(phi / (2 * Math.PI));
        const z = R * (1 - Math.cos(phi)), persp = P / (P + z), sl = Math.abs(phi) / step;
        const scale = persp * (1 + 0.08 * clamp(1 - sl, 0, 1));
        const blur = sl <= 1 ? 1.9 * sl : Math.min(1.9 + (sl - 1) * 2.1, 7);
        put(b, cx + R * Math.sin(phi) * persp, H - (horizon + (floor - horizon) * persp), scale, clamp((Math.cos(phi) + 0.55) / 0.3, 0, 1), blur, Math.round(scale * 1000));
      }
    } else {
      // a line-up: the look in the middle, its neighbours a step behind and cut off by the screen edges
      for (const b of bodies) {
        const k = rel(b.a, S.cur), e = Math.abs(k), s = Math.min(e, 1);
        put(b, W / 2 + S.unit * k, 22 + 14 * s, 1 - 0.14 * s, clamp(2.5 - e, 0, 1), 1.2 * s, 1000 - Math.round(100 * e));
      }
    }
  }

  // spring toward the target on the gsap clock (critically damped)
  const K = 95, C = 2 * Math.sqrt(K);
  let drag: null | { x0: number; y0: number; c0: number; on: boolean; lx: number; lt: number; v: number; id: number } = null;
  const tick = (_t: number, dt: number) => {
    if (!drag) {
      if (Math.abs(S.cur - S.target) > 0.0005 || Math.abs(S.vel) > 0.0005) {
        if (RM) { S.cur = S.target; S.vel = 0; }
        else {
          const h = Math.min(0.034, dt / 1000) / 3;
          for (let i = 0; i < 3; i++) { const acc = -K * (S.cur - S.target) - C * S.vel; S.vel += acc * h; S.cur += S.vel * h; }
        }
        S.dirty = true;
      } else if (S.cur !== S.target) { S.cur = S.target; S.vel = 0; S.dirty = true; }
    }
    if (S.dirty) { S.dirty = false; render(); }
  };
  G.ticker.add(tick);

  // ── index and panel ──
  function setIndex(i: number, first = false) {
    const prev = S.index; S.index = i;
    for (const b of bodies) {
      const k = rel(b.a, S.target), near = Math.abs(k) <= 2;
      b.el.classList.toggle('is-center', k === 0);
      b.el.tabIndex = near ? 0 : -1;
      if (near) b.el.removeAttribute('aria-hidden'); else b.el.setAttribute('aria-hidden', 'true');
      $('.sr', b.el).textContent = `${k === 0 ? 'View' : 'Go to'} look ${nn(b.look)}, ${D.looks[b.look].title}`;
    }
    if (prev === i) return;
    ticks.forEach((t, j) => { t.setAttribute('aria-current', String(j === i)); t.classList.toggle('is-past', j < i); });
    panels.forEach((p, j) => { p.hidden = j !== i; });
    if (!first) {
      live.textContent = `Look ${nn(i)}: ${D.looks[i].title}`;
      if (!RM) G.fromTo($$('.rw__look-head, .tee, .card__info, .card__pick, .rw__bundle', panels[i]), { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: .6, stagger: .05, ease: 'expo.out', overwrite: true, clearProps: 'transform,opacity' });
    }
    G.to(rw, { '--aura': D.looks[i].aura, duration: RM ? 0 : 1.1, ease: 'sine.inOut' });
    restartBar();
  }
  const moveTo = (T: number) => { S.target = T; setIndex(wrapN(T) % n); };
  const go = (i: number) => { let d = ((i - S.index) % n + n) % n; if (d > n / 2) d -= n; moveTo(Math.round(S.target) + d); };
  const next = () => moveTo(Math.round(S.target) + 1);
  const prev = () => moveTo(Math.round(S.target) - 1);

  // ── autoplay: one tween drives the tick bar and the step ──
  let barTween: gsap.core.Tween | null = null;
  function restartBar() {
    barTween?.kill();
    ticks.forEach((t) => G.set($('i', t), { clearProps: 'transform' }));
    if (!S.playing || S.index < 0) return;
    const bar = $('i', ticks[S.index]);
    barTween = G.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: SPEED, ease: 'none', onComplete: () => { G.set(bar, { clearProps: 'transform' }); next(); } });
    syncPause();
  }
  const syncPause = () => { barTween?.paused(S.zoom || S.hover || !S.visible || !!drag); };
  function play(v: boolean) { S.playing = v; autoBtn.setAttribute('aria-pressed', String(v)); autoBtn.setAttribute('aria-label', v ? 'Pause autoplay' : 'Play autoplay'); restartBar(); }
  const engage = () => { if (S.playing) play(false); };
  on(autoBtn, 'click', () => play(!S.playing));
  const panel = $('.rw__panel');
  on(panel, 'pointerenter', () => { S.hover = true; syncPause(); });
  on(panel, 'pointerleave', () => { S.hover = false; syncPause(); });
  const io = new IntersectionObserver((es) => { S.visible = es[0].isIntersecting; syncPause(); }, { threshold: 0.35 });
  io.observe(stage);

  on($('[data-prev]'), 'click', () => { engage(); prev(); });
  on($('[data-next]'), 'click', () => { engage(); next(); });
  ticks.forEach((t, j) => on(t, 'click', () => { engage(); go(j); }));
  $$('[data-goto]').forEach((b) => on(b, 'click', () => {
    b.closest('dialog')!.close(); closeZoom(false); engage(); go(+b.dataset.goto!);
    if (S.mobile) stage.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' });
  }));
  on(stage, 'keydown', (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); engage(); next(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); engage(); prev(); }
  });

  // ── drag to turn ──
  let suppress = false;
  on(stage, 'pointerdown', (e: PointerEvent) => {
    if (e.button !== 0 || S.zoom) return;
    drag = { x0: e.clientX, y0: e.clientY, c0: S.cur, on: false, lx: e.clientX, lt: performance.now(), v: 0, id: e.pointerId };
  });
  on(stage, 'pointermove', (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    if (!drag.on) {
      if (Math.abs(dx) < 7) return;
      if (Math.abs(e.clientY - drag.y0) > Math.abs(dx)) { drag = null; return; } // a vertical scroll on the phone
      drag.on = true; stage.setPointerCapture(e.pointerId); stage.classList.add('is-drag'); engage();
    }
    const now = performance.now(), dt = Math.max(1, now - drag.lt);
    drag.v = 0.8 * drag.v + 0.2 * (-(e.clientX - drag.lx) / S.unit) / (dt / 1000);
    drag.lx = e.clientX; drag.lt = now;
    S.cur = drag.c0 - dx / S.unit; S.vel = 0; S.dirty = true;
    const t = Math.round(S.cur); if (t !== S.target) { S.target = t; setIndex(wrapN(t) % n); }
  });
  const endDrag = () => {
    if (!drag) return;
    if (drag.on) {
      suppress = true; timers.push(window.setTimeout(() => { suppress = false; }, 0));
      S.vel = drag.v; moveTo(Math.round(S.cur + clamp(drag.v * 0.18, -1.5, 1.5)));
      stage.classList.remove('is-drag');
    }
    drag = null; syncPause();
  };
  on(stage, 'pointerup', endDrag);
  on(stage, 'pointercancel', endDrag);
  on(actors, 'click', (e: MouseEvent) => {
    const el = (e.target as Element).closest('[data-body]');
    if (!el || suppress) return;
    const b = bodies.find((x) => x.el === el)!;
    // on the phone the photos' clear margins overlap, so a tap goes by where it lands (a keyboard press has detail 0)
    const k = S.mobile && e.detail ? Math.round((e.clientX - stage.getBoundingClientRect().left - S.W / 2) / S.unit) : rel(b.a, S.target);
    engage();
    if (k === 0) openZoom(); else moveTo(Math.round(S.target) + k);
  });

  // ── look detail with the tee pin ──
  function openZoom() {
    const i = S.index, L = D.looks[i], t = D.tees[L.tee];
    S.zoom = true; syncPause(); rw.classList.add('is-zoom');
    lbImg.src = L.photo; lbImg.alt = `${L.title}: model wearing the ${t.name}`;
    $('[data-lb-n]').textContent = `Look ${nn(i)}`; $('[data-lb-t]').textContent = L.title;
    pinsEl.replaceChildren();
    const pin = document.createElement('button');
    pin.type = 'button'; pin.className = 'pin'; pin.style.left = D.pin.x + '%'; pin.style.top = D.pin.y + '%';
    pin.setAttribute('aria-label', `Shop the ${t.name}, ${money(t.price)}`);
    pin.innerHTML = '<span class="pin__dot" aria-hidden="true">1</span><span class="pin__label" aria-hidden="true"></span>';
    $('.pin__label', pin).textContent = `${t.name} · ${money(t.price)}`;
    pin.addEventListener('click', () => { pin.classList.add('is-on'); if (S.mobile) closeZoom(false); focusTee(); }, sig);
    pinsEl.append(pin);
    lb.hidden = false;
    if (S.mobile) document.documentElement.style.overflow = 'hidden';
    if (!RM) {
      G.fromTo(lb, { opacity: 0 }, { opacity: 1, duration: .35, ease: 'power2.out' });
      G.fromTo(lbFig, { scale: .9, y: 24, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: .8, ease: 'expo.out' });
      G.fromTo(pin, { scale: 0 }, { scale: 1, duration: .6, ease: 'back.out(2.4)', delay: .35 });
    }
    $('[data-lb-close]').focus({ preventScroll: true });
  }
  function closeZoom(refocus = true) {
    if (!S.zoom) return;
    S.zoom = false;
    const done = () => { lb.hidden = true; rw.classList.remove('is-zoom'); syncPause(); };
    document.documentElement.style.overflow = '';
    if (RM) done(); else G.to(lb, { opacity: 0, duration: .25, ease: 'power2.in', onComplete: done });
    if (refocus) bodies.find((b) => b.el.classList.contains('is-center'))?.el.focus({ preventScroll: true });
  }
  on($('[data-lb-close]'), 'click', () => closeZoom());
  on(document, 'keydown', (e: KeyboardEvent) => { if (e.key === 'Escape' && S.zoom && !document.querySelector('dialog[open]')) closeZoom(); });

  // ── the tee card ──
  function focusTee() {
    const card = $('.card', panels[S.index]);
    card.classList.remove('is-hot'); void card.offsetWidth; card.classList.add('is-hot');
    $('.card__pick', card).scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'nearest' });
    $<HTMLInputElement>('input:checked, input:not(:disabled)', card)?.focus({ preventScroll: true });
  }
  // product photos: swipe or scroll the track, or use the arrows and arrow keys
  const gallery = (tee: HTMLElement) => {
    const track = $('[data-track]', tee), n = track.children.length;
    if (n < 2) return;
    const prevB = $<HTMLButtonElement>('[data-gal="-1"]', tee), nextB = $<HTMLButtonElement>('[data-gal="1"]', tee), count = $('[data-gal-count]', tee);
    const at = () => Math.min(n - 1, Math.max(0, Math.round(track.scrollLeft / Math.max(1, track.clientWidth))));
    const sync = () => { const k = at(); count.textContent = `${k + 1} / ${n}`; prevB.disabled = k === 0; nextB.disabled = k === n - 1; };
    const step = (d: number) => track.scrollTo({ left: Math.min(n - 1, Math.max(0, at() + d)) * track.clientWidth, behavior: RM ? 'auto' : 'smooth' });
    on(prevB, 'click', () => step(-1));
    on(nextB, 'click', () => step(1));
    on(track, 'scroll', sync);
    on(track, 'keydown', (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); step(e.key === 'ArrowRight' ? 1 : -1); }
    });
    sync();
  };
  panels.forEach((p, i) => {
    const label = $('[data-size-label]', p);
    gallery($('.tee', p));
    $$<HTMLInputElement>('input', p).forEach((inp) => on(inp, 'change', () => { label.textContent = inp.value; }));
    // Buy now: put this tee in the bag (once) and go straight to checkout
    const buy = $<HTMLButtonElement>('[data-buy]', p);
    on(buy, 'click', () => {
      const size = $<HTMLInputElement>('input:checked', p)?.value;
      if (!size) return toast('Pick a size first');
      const id = D.looks[i].tee;
      if (!bag.some((e) => e.id === id && e.size === size)) { bag.push({ id, size, qty: 1 }); save(); renderBag(); }
      $('span', buy).textContent = 'Going to checkout'; buy.disabled = true;
      window.location.href = '/checkout';
    });
    // coming back with the browser's Back button shows the page as it was left, so reset the button
    on(window, 'pageshow', () => { $('span', buy).textContent = 'Buy now'; buy.disabled = false; });
    const add = $<HTMLButtonElement>('[data-add]', p);
    on(add, 'click', () => {
      const size = $<HTMLInputElement>('input:checked', p)?.value;
      if (!size) return toast('Pick a size first');
      addToBag(D.looks[i].tee, size);
      const span = $('span', add), old = span.textContent;
      span.textContent = 'Added to your bag'; add.classList.add('is-done');
      timers.push(window.setTimeout(() => { span.textContent = old; add.classList.remove('is-done'); }, 1800));
    });
  });

  // ── venom goo on Buy now: mouse + WebGL2 only, fetched after the page settles so it never slows the first paint ──
  let venomOff: (() => void) | undefined, dead = false;
  const canVenom = !RM && matchMedia('(hover: hover) and (pointer: fine)').matches && 'WebGL2RenderingContext' in window
    && !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (canVenom) {
    const load = () => import('./venom').then((m) => { if (!dead) venomOff = m.mountVenom(() => $<HTMLElement>('.rw__look:not([hidden]) [data-buy]')); }).catch(() => {});
    if (typeof requestIdleCallback === 'function') requestIdleCallback(load, { timeout: 2500 }); else timers.push(setTimeout(load, 1500) as unknown as number);
  }

  // ── start ──
  measure();
  const ro = new ResizeObserver(measure); ro.observe(stage);
  setIndex(0, true);
  renderBag();
  ctx.add(() => {
    if (!RM) {
      G.from('.rw__h1, .rw__intro', { y: 24, opacity: 0, duration: 1, ease: 'expo.out', stagger: .08 });
      G.to(aura, { scale: 1.07, opacity: .78, duration: 3.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    }
  });
  play(!RM);

  return () => {
    dead = true; venomOff?.();
    ac.abort(); ro.disconnect(); io.disconnect(); G.ticker.remove(tick); barTween?.kill(); ctx.revert();
    timers.forEach(clearTimeout); clearTimeout(toastT);
    $$('[data-clone]', actors).forEach((c) => c.remove());
    document.documentElement.style.overflow = '';
  };
}
