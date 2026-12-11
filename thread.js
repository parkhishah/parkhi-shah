gsap.registerPlugin(ScrollTrigger);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;
const open = document.querySelector('.open');
const svg = document.querySelector('.threads');
const ribs = [...document.querySelectorAll('.rib')];
const COLORS = ['#D2A45E', '#5E7F7B', '#5B4660', '#A85F78', '#7F8AA5', '#C17A52'];
const N = 260, TAU = Math.PI * 2;
// Fixed shapes, so the tangle looks the same on every visit.
const SHAPE = [[2, 5, .2, 1.1], [3, 4, 2.1, .3], [2, 7, 4.0, 2.2], [3, 5, 1.2, 3.6], [2, 6, 5.3, 4.4], [3, 6, .7, 5.1]];

const paths = COLORS.map(c => {
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('stroke', c);
  svg.append(p);
  return p;
});

const state = { p: 0 };
let box, rows, knot;
if (!reduce) root.classList.add('anim');

function measure() {
  box = svg.getBoundingClientRect();
  svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
  const phone = box.width < 760;
  knot = phone ? { x: box.width * .52, y: box.height * .42, w: box.width * .4, h: box.height * .17 }
               : { x: box.width * .67, y: box.height * .45, w: box.width * .23, h: box.height * .29 };
  rows = ribs.map(r => {
    const b = r.getBoundingClientRect();
    return { x0: b.left - box.left, x1: b.right - box.left, y: b.top - box.top + b.height / 2 };
  });
}

const ease = gsap.parseEase('power2.inOut');
function point(k, i, t) {
  const s = i / (N - 1), [a, b, f, g] = SHAPE[k];
  const drift = reduce ? 0 : t * .12;
  let x = knot.x + knot.w * (.68 * Math.sin(TAU * a * s + f + drift) + .32 * Math.sin(TAU * b * s + g - drift));
  let y = knot.y + knot.h * (.62 * Math.cos(TAU * (a + .5) * s + g - drift) + .38 * Math.sin(TAU * (b - 1) * s + f + drift));
  const q = ease(gsap.utils.clamp(0, 1, state.p * 1.5 - s * .3 - k * .05));
  const r = rows[k];
  return [x + (r.x0 + (r.x1 - r.x0) * s - x) * q, y + (r.y - y) * q];
}

function draw(t) {
  paths.forEach((p, k) => {
    let d = '';
    for (let i = 0; i < N; i++) {
      const pt = point(k, i, t);
      d += (i ? 'L' : 'M') + pt[0].toFixed(1) + ' ' + pt[1].toFixed(1);
    }
    p.setAttribute('d', d);
  });
}

measure(); draw(0);
new ResizeObserver(() => { measure(); draw(gsap.ticker.time); }).observe(open);
document.fonts.ready.then(() => { measure(); draw(gsap.ticker.time); });

let lenis;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  gsap.timeline({ scrollTrigger: { trigger: '.open', start: 'top top', end: 'bottom bottom', scrub: 0.5 }, defaults: { ease: 'none' } })
    .to('.hero', { autoAlpha: 0, y: -60, duration: .22 }, .04)
    .to(state, { p: 1, duration: .6 }, .04)
    .fromTo('.measure header', { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: .2 }, .3)
    .fromTo(['.yr', '.axis'], { autoAlpha: 0 }, { autoAlpha: 1, duration: .2 }, .45)
    .fromTo('.rib', { scaleY: 0 }, { scaleY: 1, duration: .12, stagger: .02 }, .62)
    .fromTo('.lab', { autoAlpha: 0 }, { autoAlpha: 1, duration: .12, stagger: .02 }, .62)
    .fromTo('.note', { opacity: 0 }, { opacity: 1, duration: .08 }, .8)
    .to('.threads', { autoAlpha: 0, duration: .05 }, .78)
    .to({}, { duration: .12 }, .88);

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(open);
  gsap.ticker.add(t => { if (visible && state.p < 1) draw(t); });

}

// Contact envelope: opens once, then the letter's buttons take over.
const mail = document.querySelector('.mail');
mail.querySelector('.opener').addEventListener('click', e => {
  mail.classList.add('is-open');
  e.currentTarget.setAttribute('aria-expanded', 'true');
  const letter = mail.querySelector('.letter');
  letter.inert = false;
  setTimeout(() => letter.querySelector('.copy').focus({ preventScroll: true }), reduce ? 0 : 700);
});
mail.querySelector('.copy').addEventListener('click', async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText('ps6025@nyu.edu'); b.textContent = 'Copied'; }
  catch { b.textContent = 'Press Ctrl+C to copy'; getSelection().selectAllChildren(mail.querySelector('.addr')); }
  setTimeout(() => { b.textContent = 'Copy address'; }, 2200);
});

// Side thread: picks up where the tangle leaves off and marks the current section.
const rail = document.querySelector('.rail');
const items = [...rail.querySelectorAll('li')];
const targets = ['experience', 'about', 'work', 'projects', 'trends', 'reading', 'music', 'contact'].map(id => document.getElementById(id));
items.forEach((li, k) => li.style.setProperty('--k', k));
rail.style.setProperty('--n', items.length);
let stops = [];
function railMeasure() {
  const vh = innerHeight, max = document.documentElement.scrollHeight - vh;
  stops = targets.map((el, k) => {
    if (k === 0 && !reduce) return open.offsetTop + (open.offsetHeight - vh) * 0.8;
    const top = el.getBoundingClientRect().top + scrollY;
    return Math.min(max - (targets.length - 1 - k) * 2, top - vh * 0.45);
  });
}
let current = -1, flashTimer;
function railUpdate() {
  const y = scrollY, n = stops.length;
  let i = -1;
  for (let k = 0; k < n; k++) if (y >= stops[k] - 1) i = k;
  rail.classList.toggle('show', i >= 0);
  const f = i < 0 ? 0 : i === n - 1 ? 1 : gsap.utils.clamp(0, 1, (y - stops[i]) / (stops[i + 1] - stops[i]));
  rail.style.setProperty('--f', i < 0 ? 0 : (i + f) / (n - 1));
  rail.classList.toggle('dark', i === n - 1);
  if (i !== current) {
    current = i;
    items.forEach((li, k) => { li.classList.toggle('on', k === i); li.classList.toggle('done', k < i); });
    if (i >= 0) {
      const li = items[i];
      li.classList.add('flash'); clearTimeout(flashTimer);
      flashTimer = setTimeout(() => li.classList.remove('flash'), 1600);
    }
  }
}
items.forEach((li, k) => li.querySelector('a').addEventListener('click', e => {
  e.preventDefault();
  const y = k === 0 ? stops[0] + 2 : targets[k].getBoundingClientRect().top + scrollY;
  if (lenis) lenis.scrollTo(y, { duration: 1.2 }); else scrollTo({ top: y });
}));
railMeasure(); railUpdate();
addEventListener('resize', () => { railMeasure(); railUpdate(); });
document.fonts.ready.then(() => { railMeasure(); railUpdate(); });
if (lenis) lenis.on('scroll', railUpdate); else addEventListener('scroll', railUpdate, { passive: true });

// Bookshelf: pick a spine to see its cover and back-cover blurb.
const spines = [...document.querySelectorAll('.spine')];
const view = document.querySelector('.bookview');
function showBook(b, animate) {
  spines.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  const cover = view.querySelector('.cover');
  cover.style.setProperty('--c', b.style.getPropertyValue('--c'));
  cover.style.setProperty('--ink', b.style.getPropertyValue('--ink') || '#fff');
  const img = cover.querySelector('img');
  img.classList.remove('fail');
  img.onerror = () => img.classList.add('fail');
  img.src = b.dataset.cover || '';
  img.alt = `Cover of ${b.dataset.title}`;
  view.querySelector('.bt').textContent = b.dataset.title;
  view.querySelector('.ba').textContent = b.dataset.author;
  view.querySelector('.bb').textContent = b.dataset.blurb;
  if (animate && !reduce) {
    gsap.fromTo(cover, { rotateY: -70, transformOrigin: 'left center', opacity: 0 }, { rotateY: 0, opacity: 1, duration: .7, ease: 'expo.out' });
    gsap.fromTo('.backcover', { opacity: 0, x: -16 }, { opacity: 1, x: 0, duration: .6, delay: .12, ease: 'expo.out' });
  }
}
spines.forEach(b => b.addEventListener('click', () => showBook(b, true)));
showBook(spines[0], false);

// Record player: choose a sleeve to play its 30-second preview; choose it again to stop.
const deck = document.querySelector('.deck');
const sleeves = [...document.querySelectorAll('.sleeve')];
const now = document.querySelector('.now');
const audio = new Audio();
audio.preload = 'none';
let playing = null;
function setUI(sl) {
  playing = sl;
  sleeves.forEach(x => { x.setAttribute('aria-pressed', String(x === sl)); x.querySelector('em').textContent = x === sl ? 'Stop' : 'Play'; });
  deck.classList.toggle('playing', !!sl);
  if (sl) {
    deck.querySelector('.label').style.setProperty('--art', `url("${sl.dataset.art}")`);
    now.textContent = `Now playing: ${sl.querySelector('b').textContent} by ${sl.dataset.artist}`;
  } else now.textContent = '';
}
sleeves.forEach(sl => sl.addEventListener('click', async () => {
  if (playing === sl) { audio.pause(); setUI(null); return; }
  setUI(sl);
  audio.src = sl.dataset.preview;
  audio.volume = 0.85;
  try { await audio.play(); }
  catch { if (playing === sl) { setUI(null); now.textContent = 'That preview couldn’t load. Please try again.'; } }
}));
audio.addEventListener('ended', () => setUI(null));

// Projects: small cards; the one you open grows to full width and shows its details.
gsap.registerPlugin(Flip);
const pcards = [...document.querySelectorAll('.pcard')];
function setOpen(card, open) {
  card.classList.toggle('is-open', open);
  const b = card.querySelector('.ptoggle');
  b.setAttribute('aria-expanded', String(open));
  card.querySelector('.pdetail').hidden = !open;
}
pcards.forEach(card => card.querySelector('.ptoggle').addEventListener('click', () => {
  const opening = !card.classList.contains('is-open');
  const state = Flip.getState(pcards);
  pcards.forEach(c => setOpen(c, opening && c === card));
  if (reduce) return;
  Flip.from(state, { duration: .65, ease: 'expo.inOut', absolute: false, scale: false, onComplete: () => ScrollTrigger.refresh() });
  if (opening) {
    gsap.fromTo(card.querySelector('.pdetail'), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .5, delay: .35, ease: 'expo.out' });
    setTimeout(() => {
      const r = card.getBoundingClientRect();
      if (r.top < 0 || r.bottom > innerHeight) (lenis ? lenis.scrollTo(card, { offset: -40, duration: .8 }) : card.scrollIntoView({ block: 'start' }));
    }, 680);
  }
}));
