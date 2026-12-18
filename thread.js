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
  knot = phone ? { x: box.width * .55, y: box.height * .27, w: box.width * .36, h: box.height * .1 }
               : { x: box.width * .7, y: box.height * .36, w: box.width * .2, h: box.height * .21 };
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
const targets = ['experience', 'work', 'projects', 'interests', 'contact'].map(id => document.getElementById(id));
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
  rail.classList.toggle('dark', i >= n - 2);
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

// Dorm room: the bookshelf, the iPod and the trend board each zoom in to a closer view.
const room = document.getElementById('room');
const stage = room.querySelector('.stage');
const zoom = document.querySelector('.zoom');
const panels = [...zoom.querySelectorAll('.zp')];
const behind = [...document.querySelectorAll('main, .rail')];
let lastFocus = null, closeTimer;
function openView(name, from) {
  clearTimeout(closeTimer);
  const r = from.getBoundingClientRect(), s = stage.getBoundingClientRect();
  stage.style.setProperty('--ox', `${(r.left + r.width / 2 - s.left) / s.width * 100}%`);
  stage.style.setProperty('--oy', `${(r.top + r.height / 2 - s.top) / s.height * 100}%`);
  stage.style.setProperty('--tx', `${s.left + s.width / 2 - (r.left + r.width / 2)}px`);
  stage.style.setProperty('--ty', `${s.top + s.height / 2 - (r.top + r.height / 2)}px`);
  lastFocus = from;
  room.classList.add('zoomed');
  if (name === 'ipod') room.classList.add('seen');
  panels.forEach(p => { p.hidden = p.dataset.panel !== name; });
  zoom.setAttribute('aria-labelledby', `zh-${name}`);
  zoom.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => zoom.classList.add('in')));
  behind.forEach(el => { el.inert = true; });
  if (lenis) lenis.stop(); else document.documentElement.style.overflow = 'hidden';
  const panel = panels.find(p => p.dataset.panel === name);
  setTimeout(() => (panel.querySelector('.song.sel, .b-next') || zoom.querySelector('.zclose')).focus({ preventScroll: true }), reduce ? 0 : 350);
}
function closeView() {
  if (zoom.hidden) return;
  zoom.classList.remove('in');
  room.classList.remove('zoomed');
  behind.forEach(el => { el.inert = false; });
  if (lenis) lenis.start(); else document.documentElement.style.overflow = '';
  stopSong();
  closeTimer = setTimeout(() => { zoom.hidden = true; }, reduce ? 0 : 450);
  if (lastFocus) lastFocus.focus({ preventScroll: true });
}
zoom.querySelector('.scrim').addEventListener('click', closeView);
zoom.querySelector('.zclose').addEventListener('click', closeView);
addEventListener('keydown', e => { if (e.key === 'Escape') closeView(); });
// On a phone the scene is wider than the screen: start on the shelf.
const roomwrap = room.parentElement;
room.querySelectorAll('.hs').forEach(b => b.addEventListener('click', () => openView(b.dataset.open, b)));

// Books: a spine opens that book; arrows flip through the shelf.
const spines = [...room.querySelectorAll('.spine')];
const view = zoom.querySelector('.bookview');
let bookAt = 0;
function showBook(k, animate) {
  bookAt = (k + spines.length) % spines.length;
  const b = spines[bookAt];
  const cover = view.querySelector('.cover');
  cover.style.setProperty('--c', b.style.getPropertyValue('--c'));
  cover.style.setProperty('--ink', b.style.getPropertyValue('--ink') || '#fff');
  const img = cover.querySelector('img');
  img.classList.remove('fail');
  img.onerror = () => img.classList.add('fail');
  img.src = b.dataset.cover || '';
  img.alt = `Cover of ${b.dataset.title}`;
  view.querySelector('.bt').textContent = view.querySelector('.bt2').textContent = b.dataset.title;
  view.querySelector('.ba').textContent = view.querySelector('.ba2').textContent = b.dataset.author;
  view.querySelector('.bb').textContent = b.dataset.blurb;
  zoom.querySelector('.bcount').textContent = `${bookAt + 1} of ${spines.length}`;
  if (animate && !reduce) {
    gsap.fromTo(cover, { rotateY: -60, transformOrigin: 'left center', opacity: 0 }, { rotateY: 0, opacity: 1, duration: .7, ease: 'expo.out' });
    gsap.fromTo('.backcover', { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: .6, delay: .1, ease: 'expo.out' });
  }
}
spines.forEach((b, k) => b.addEventListener('click', () => { showBook(k, false); openView('books', room.querySelector('.books')); }));
zoom.querySelector('.b-prev').addEventListener('click', () => showBook(bookAt - 1, true));
zoom.querySelector('.b-next').addEventListener('click', () => showBook(bookAt + 1, true));
showBook(0, false);

// iPod: pick a song for its 30-second preview. The wheel skips, plays and pauses.
const songs = [...zoom.querySelectorAll('.song')];
const npText = zoom.querySelector('.np-text');
const npBar = zoom.querySelector('.np-bar');
const barState = zoom.querySelector('.bar-state');
const audio = new Audio();
audio.preload = 'none';
let sel = 0, playingAt = -1;
function title(k) { return `${songs[k].querySelector('b').textContent} by ${songs[k].dataset.artist}`; }
function paint() {
  songs.forEach((s, k) => { s.classList.toggle('sel', k === sel); s.classList.toggle('playing', k === playingAt); s.setAttribute('aria-pressed', String(k === playingAt)); });
  songs[sel].scrollIntoView({ block: 'nearest' });
  barState.textContent = playingAt >= 0 ? 'Now playing' : 'Now listening';
}
function select(k, focus) {
  sel = (k + songs.length) % songs.length;
  paint();
  if (focus) songs[sel].focus({ preventScroll: true });
}
async function playSong(k) {
  select(k);
  playingAt = sel; paint();
  npText.textContent = title(sel);
  audio.src = songs[sel].dataset.preview;
  audio.volume = 0.85;
  try { await audio.play(); }
  catch { if (playingAt === k) { playingAt = -1; paint(); npText.textContent = 'That preview couldn’t load. Try again?'; } }
}
function stopSong() { audio.pause(); playingAt = -1; paint(); }
function toggle() { if (playingAt === sel && !audio.paused) { audio.pause(); playingAt = -1; paint(); npText.textContent = `Paused: ${title(sel)}`; } else playSong(sel); }
function skip(d) { if (playingAt >= 0) playSong(sel + d); else select(sel + d, true); }
songs.forEach((s, k) => s.addEventListener('click', () => (k === playingAt && !audio.paused ? toggle() : playSong(k))));
zoom.querySelector('.w-prev').addEventListener('click', () => skip(-1));
zoom.querySelector('.w-next').addEventListener('click', () => skip(1));
zoom.querySelector('.w-play').addEventListener('click', toggle);
zoom.querySelector('.w-hub').addEventListener('click', toggle);
zoom.querySelector('.w-menu').addEventListener('click', closeView);
zoom.querySelector('.songs').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); select(sel + (e.key === 'ArrowDown' ? 1 : -1), true); }
});
let wheelAcc = 0;
zoom.querySelector('.wheel').addEventListener('wheel', e => {
  e.preventDefault(); wheelAcc += e.deltaY;
  if (Math.abs(wheelAcc) > 40) { select(sel + Math.sign(wheelAcc)); wheelAcc = 0; }
}, { passive: false });
audio.addEventListener('timeupdate', () => npBar.style.setProperty('--t', `${audio.duration ? audio.currentTime / audio.duration * 100 : 0}%`));
audio.addEventListener('ended', () => { playingAt = -1; paint(); npText.textContent = 'Pick another song'; npBar.style.setProperty('--t', '0%'); });
paint();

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
