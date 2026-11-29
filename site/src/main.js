// ─────────────────────────────────────────────────────────────────────────────
// Scroll director: Lenis inertia + GSAP ScrollTrigger choreograph the story,
// and write the brain's target state as each chapter takes the stage.
// ─────────────────────────────────────────────────────────────────────────────
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createBrain, REGIONS } from './brain.js';
import { createNeurons } from './neurons.js';
import { minimalDial } from './hud.js';
import { splitChars, flipIn, scramble, lightUp, megaBand } from './type.js';

gsap.registerPlugin(ScrollTrigger);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── smooth scroll ───────────────────────────────────────────────────────── */
const lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.9 });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); lenis.scrollTo(a.getAttribute('href'), { duration: 1.8 }); }));

/* ── HUD instruments ─────────────────────────────────────────────────────── */
$('[data-instrument="hero"]').innerHTML = minimalDial({ accent: '#FF5A1F', theme: 'light', labels: [[40, 'EB · 01'], [160, 'LIMBIC'], [250, 'SIGNAL']], arc: [300, 352] });
$('[data-instrument="engine"]').innerHTML = minimalDial({ accent: '#FF5A1F', theme: 'light', labels: [[60, 'REGION SCAN'], [210, 'CORTEX']], arc: [20, 80] });
$('[data-instrument="trust"]').innerHTML = minimalDial({ accent: '#FF5A1F', theme: 'light', labels: [[40, 'TRUST'], [200, 'RELATIONSHIP']], arc: [110, 170] });

/* ── split headlines into characters (see type.js) ────────────────────────── */
const splits = new Map($$('[data-split]').map((el) => [el, splitChars(el)]));
const regionTitles = $$('.region h3').map((h) => splitChars(h));

/* ── brain ───────────────────────────────────────────────────────────────── */
const brain = createBrain($('#gl'));
const S = brain.state;
const PRESETS = {
  hero: { opacity: 1, x: 0.62, y: 0, scale: 1, explode: 0, focus: 0, orbit: 0, tilt: 0.08 },
  problem: { opacity: 0 },
  engine: { opacity: 1, x: -0.22, y: -0.05, scale: 1.18, explode: 0, tilt: 0.12 },
  memory: { opacity: 0.16, x: -0.7, y: 0, scale: 0.7, explode: 0.25, focus: 0 },
  moment: { opacity: 0 },
  launch: { opacity: 0 },
  learn: { opacity: 0.32, x: -0.55, y: -0.1, scale: 0.8, explode: 0.12, focus: 0 },
  cta: { opacity: 0.7, x: 0, y: 0.05, scale: 0.95, focus: 0 },
};
function setRegions(arr) { for (let i = 0; i < 4; i++) S.regions[i] = arr[i] || 0; }
const MOBILE = window.innerWidth < 760;
const HERO_X = MOBILE ? 0 : 0.62, HERO_Y = MOBILE ? 1.05 : 0, HERO_SCALE = MOBILE ? 0.8 : 1;
PRESETS.hero = { ...PRESETS.hero, x: HERO_X, y: HERO_Y, scale: HERO_SCALE };
function applyPreset(id) {
  const p = PRESETS[id];
  if (!p) return;
  Object.assign(S, p);
  if (id !== 'engine') { setRegions([0, 0, 0, 0]); S.focus = 0; }
}

/* ── chapter tracking, frame HUD, nav contrast ───────────────────────────── */
const chapterEl = $('#chapter'), pctEl = $('#pct'), pctBar = $('#pctbar'), knob = $('.knob');
lenis.on('scroll', ({ progress }) => {
  const p = Math.round(clamp(progress) * 100);
  pctEl.textContent = String(p).padStart(3, '0');
  pctBar.style.width = p * 1.2 + 'px';
  knob?.style.setProperty('--rot', (p * 7.2).toFixed(1) + 'deg');
});
const t0 = performance.now();
setInterval(() => {
  const s = (performance.now() - t0) / 1000;
  const f = Math.floor((s % 1) * 30);
  $('#clock').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
}, 33);

/* ── 00 HERO intro ───────────────────────────────────────────────────────── */
applyPreset('hero');
S.explode = 1.4; // the brain assembles on load
const intro = gsap.timeline({ delay: 0.2 });
intro.to(S, { explode: 0, duration: 2.6, ease: 'expo.out' }, 0);
intro.add(flipIn(splits.get($('#hero .display')), $('#hero .display'), { stagger: 0.035, duration: 1.5 }), 0.35);
intro.add(() => scramble($('#hero .eyebrow'), { duration: 1.1 }), 0.25);
intro.add(() => $$('.readout .mono, .frame .mono').forEach((el, i) => scramble(el, { duration: 0.8, delay: i * 0.05 })), 1.0);
intro.from('#hero .reveal', { opacity: 0, y: 30, filter: 'blur(10px)', duration: 1.2, stagger: 0.12, ease: 'expo.out' }, 0.8);
intro.add(() => $('#hero .instrument').classList.add('on'), 0.4);
intro.from('.frame > div, .nav', { opacity: 0, duration: 1, stagger: 0.08 }, 0.6);
intro.from('.hk-row', { yPercent: 60, opacity: 0, duration: 1.6, stagger: 0.15, ease: 'expo.out' }, 0.1);
const roNum = $('#roNum');
intro.to({ v: 0 }, { v: 89, duration: 2.4, ease: 'expo.out', onUpdate() { roNum.textContent = Math.round(this.targets()[0].v); } }, 0.9);
// hero exit: pinned fly-through — copy dissolves, the dial zooms past, the brain rushes the camera
{
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '#hero', start: 'top top', end: '+=90%', pin: true, scrub: 0.5,
      onToggle: (self) => { if (self.isActive) chapterEl.textContent = '00 · BOOT'; },
      onUpdate: (self) => {
        if (!self.isActive) return;
        const p = self.progress, e = p * p;
        S.opacity = 1; S.focus = 0; S.regions.fill(0);
        S.scale = HERO_SCALE + e * 2.8;
        S.explode = Math.max(0, p - 0.25) * 1.8;
        S.x = HERO_X * (1 - p);
        S.y = HERO_Y * (1 - p);
        S.orbit = p * 1.4;
      },
    },
  });
  tl.to('.hero-copy', { yPercent: -35, opacity: 0, filter: 'blur(14px)', duration: 0.35, ease: 'power2.in' }, 0)
    .to('.readout', { y: -60, opacity: 0, filter: 'blur(10px)', duration: 0.3, ease: 'power2.in' }, 0)
    .to('.scroll-cue', { opacity: 0, duration: 0.1 }, 0)
    .to('.hero-dial', { scale: 2.6, rotate: 60, opacity: 0, duration: 1, ease: 'power2.in' }, 0)
    .to('.hero-kinetic', { scale: 1.6, opacity: 0, duration: 0.8, ease: 'power2.in' }, 0);
}
// 3D headline: the copy block tilts toward the pointer, layers sit at different depths
if (window.matchMedia('(hover: hover)').matches) {
  const tilt = $('[data-tilt]');
  const rx = gsap.quickTo(tilt, 'rotationX', { duration: 0.9, ease: 'power3' }), ry = gsap.quickTo(tilt, 'rotationY', { duration: 0.9, ease: 'power3' });
  const layers = [['.eyebrow', 40], ['.display', 90], ['.lede', 30], ['.ctas', 60]].map(([sel, z]) => [tilt.querySelector(sel), z]);
  layers.forEach(([el, z]) => gsap.set(el, { z }));
  window.addEventListener('pointermove', (e) => {
    if (window.scrollY > window.innerHeight) return;
    ry(((e.clientX / window.innerWidth) - 0.5) * 14);
    rx(-((e.clientY / window.innerHeight) - 0.5) * 10);
  });
}

/* ── generic headline reveals: 3D letter flips + RGB split, labels decode, ledes light up ── */
splits.forEach((chars, el) => {
  if (el.closest('#hero') || el.classList.contains('verdict')) return;
  gsap.set(chars, { opacity: 0 });
  let tl = null;
  ScrollTrigger.create({
    trigger: el, start: 'top 82%',
    onEnter: () => { tl?.kill(); tl = flipIn(chars, el); },
    onLeaveBack: () => { tl?.kill(); gsap.set(chars, { opacity: 0 }); },
  });
});
$$('.eyebrow, .mem-index .mono, .delta header, .step header, .chat-head span').forEach((el) => {
  if (el.closest('#hero')) return;
  ScrollTrigger.create({ trigger: el, start: 'top 90%', onEnter: () => scramble(el, { duration: 0.9 }) });
});
$$('.lede').forEach((el) => { if (!el.closest('#hero')) lightUp(el, ScrollTrigger); });
$$('.mega').forEach((el) => megaBand(el, ScrollTrigger, () => lenis.velocity));
// hero word rows lean with scroll speed (they also drift on their own via CSS)
{
  const rows = $$('.hk-row');
  const sk = rows.map((r) => gsap.quickTo(r, 'skewX', { duration: 0.4, ease: 'power3' }));
  gsap.ticker.add(() => { const v = Math.max(-18, Math.min(18, -lenis.velocity * 0.5)); sk.forEach((f, i) => f(i ? -v : v)); });
}

/* ── 01 PROBLEM (pinned) ─────────────────────────────────────────────────── */
{
  const tl = gsap.timeline({ scrollTrigger: { trigger: '#problem', start: 'top top', end: '+=200%', pin: '.problem-stage', scrub: 0.6 } });
  tl.from('.quote', { scale: 0.7, opacity: 0, y: 60, duration: 0.6, ease: 'back.out(1.6)' }, 0.05);
  $$('.bot').forEach((b, i) => tl.from(b, { x: 220, opacity: 0, scale: 0.6, rotate: 6, duration: 0.35, ease: 'back.out(2)' }, 0.55 + i * 0.25));
  tl.to('.quote', { x: () => (window.innerWidth < 760 ? 0 : -window.innerWidth * 0.12), duration: 0.5 }, 0.55);
  tl.to('.bot', { '--strike': 1, duration: 0.3, stagger: 0.1 }, 1.45);
  tl.to('.bot', { opacity: 0.35, filter: 'grayscale(1)', duration: 0.3 }, 1.7);
  tl.from(splits.get($('.verdict')), { yPercent: 120, rotateX: -100, opacity: 0, duration: 0.5, stagger: 0.012, ease: 'expo.out' }, 1.75);
  tl.to('.quote', { opacity: 0.35, filter: 'grayscale(1) blur(2px)', scale: 0.92, duration: 0.4 }, 2.05);
  tl.from('.lost', { opacity: 0, y: 20, duration: 0.3 }, 2.2);
  tl.to({}, { duration: 0.3 });
}

/* ── 02 ENGINE (pinned brain dive) ───────────────────────────────────────── */
{
  const panels = $$('.region'), rail = $$('.rail li');
  let shown = -2;
  const engDial = $('.engine-dial');
  const showRegion = (i) => {
    if (i === shown) return;
    shown = i;
    panels.forEach((p, k) => gsap.to(p, k === i
      ? { opacity: 1, x: 0, duration: 0.9, ease: 'expo.out', overwrite: true }
      : { opacity: 0, x: k < i ? -40 : 40, duration: 0.45, ease: 'power2.in', overwrite: true }));
    rail.forEach((li, k) => { li.classList.toggle('on', k === i); li.style.setProperty('--c', REGIONS[k].color); });
    if (i >= 0) {
      engDial.querySelector('svg').style.setProperty('--acc', REGIONS[i].color);
      flipIn(regionTitles[i], panels[i].querySelector('h3'), { stagger: 0.03, duration: 1 });
      scramble(panels[i].querySelector('header'), { duration: 0.7 });
      scramble(panels[i].querySelector('.r-role'), { duration: 0.6, delay: 0.15 });
    }
    gsap.to('.engine-intro', { opacity: i < 0 ? 1 : 0, y: i < 0 ? 0 : -30, duration: 0.6, overwrite: true });
  };
  ScrollTrigger.create({
    trigger: '#engine', start: 'top top', end: '+=460%', pin: '.engine-stage', scrub: true,
    onEnter: () => engDial.querySelector('svg').classList.add('on'),
    onUpdate: (self) => {
      const p = self.progress;
      const idx = p < 0.12 ? -1 : Math.min(3, Math.floor((p - 0.12) / 0.22));
      const regs = [0, 0, 0, 0];
      if (idx >= 0) regs[idx] = 1;
      setRegions(regs);
      S.focus = idx >= 0 ? 1 : 0;
      S.orbit = -0.6 + p * 2.4;           // fly around the brain while scrolling
      S.scale = 1.12 + Math.sin(p * Math.PI) * 0.18;
      S.x = idx >= 0 ? -0.3 : 0;
      showRegion(idx);
    },
  });
}

/* ── 03 MEMORY (pinned neuron growth) ────────────────────────────────────── */
{
  const tags = $$('.mem-tags .tag'), count = $('#memCount');
  const neurons = createNeurons($('#neurons'), {
    onNode: (i, on) => {
      const t = tags[i];
      if (!t) return;
      t.classList.toggle('on', on);
      count.textContent = String(tags.filter((e) => e.classList.contains('on')).length).padStart(2, '0');
    },
  });
  let live = false;
  ScrollTrigger.create({
    trigger: '#memory', start: 'top top', end: '+=260%', pin: '.memory-stage', scrub: true,
    onUpdate: (self) => { neurons.grow = clamp(self.progress * 1.15); },
  });
  ScrollTrigger.create({ trigger: '#memory', start: 'top bottom', end: 'bottom top', onToggle: (self) => { live = self.isActive; } });
  gsap.ticker.add((time) => {
    if (!live) return;
    neurons.draw(time);
    // tags ride on their nodes every frame (stays correct through any resize)
    const [w, h] = neurons.size;
    tags.forEach((t, i) => {
      const [x, y, side] = neurons.tagPos(i);
      // keep the whole pill on screen: right-side tags grow rightwards, left-side leftwards
      const tw = t.offsetWidth, m = 10;
      const cx = side > 0 ? Math.max(m, Math.min(w - tw - m, x)) : Math.min(w - m, Math.max(tw + m, x));
      const top = w < 900 ? h * 0.4 : 100;
      t.style.setProperty('--tx', cx.toFixed(1) + 'px');
      t.style.setProperty('--ty', Math.max(top, Math.min(h - 30, y)).toFixed(1) + 'px');
      t.dataset.side = side > 0 ? 'r' : 'l';
    });
  });
}

/* ── 04 MOMENT (pinned trust instrument) ─────────────────────────────────── */
{
  const msgs = $$('.chat [data-at]'), num = $('#trustNum'), mode = $('#trustMode'), inst = $('.moment-instrument');
  ScrollTrigger.create({
    trigger: '#moment', start: 'top top', end: '+=240%', pin: '.moment-stage', scrub: true,
    onEnter: () => $('#moment .instrument').classList.add('on'),
    onUpdate: (self) => {
      const p = self.progress;
      msgs.forEach((m) => m.classList.toggle('on', p >= +m.dataset.at));
      const trust = p < 0.6 ? 52 : lerp(52, 89, clamp((p - 0.6) / 0.25));
      num.textContent = Math.round(trust);
      inst.style.setProperty('--trust', (trust / 100).toFixed(3));
      mode.textContent = p < 0.18 ? 'READING…' : p < 0.36 ? 'BUDGET STRESS' : p < 0.6 ? 'STEP BACK' : 'TRUST ↑';
      mode.style.color = p < 0.6 ? 'var(--coral)' : '#00b85c';
    },
  });
  gsap.from('.callout', { opacity: 0, scale: 0.8, stagger: 0.2, scrollTrigger: { trigger: '#moment', start: 'top 40%' } });
}

/* ── 05 LAUNCH ───────────────────────────────────────────────────────────── */
{
  gsap.from('.step', { y: 140, opacity: 0, rotate: (i) => [-3, 2, -2][i], duration: 1.3, stagger: 0.15, ease: 'expo.out', scrollTrigger: { trigger: '.launch-grid', start: 'top 85%' } });
  // parallax: the staggered cards drift at different speeds
  $$('.step').forEach((el, i) => gsap.to(el, { y: -60 * (i + 1), ease: 'none', scrollTrigger: { trigger: '#launch', start: 'top bottom', end: 'bottom top', scrub: true } }));
  const typed = $('.typed');
  ScrollTrigger.create({
    trigger: '.launch-grid', start: 'top 70%', once: true,
    onEnter: () => {
      const txt = typed.dataset.text;
      gsap.to({ n: 0 }, { n: txt.length, duration: 1.1, ease: 'none', onUpdate() { typed.textContent = txt.slice(0, Math.round(this.targets()[0].n)); } });
      $$('.sliders i').forEach((i, k) => setTimeout(() => i.style.setProperty('--s', 1), 300 + k * 180));
      $$('.channels span').forEach((c, k) => setTimeout(() => c.classList.add('on'), 900 + k * 260));
    },
  });
}

/* ── 06 LEARN (pinned chart draw) ────────────────────────────────────────── */
{
  const line = $('.delta-svg .line'), area = $('.delta-svg .area');
  const len = line.getTotalLength();
  line.style.strokeDasharray = len; line.style.strokeDashoffset = len;
  const conv = $('#conv'), ret = $('#ret');
  ScrollTrigger.create({
    trigger: '#learn', start: 'top top', end: '+=160%', pin: '.learn-stage', scrub: true,
    onUpdate: (self) => {
      const p = clamp(self.progress * 1.25);
      line.style.strokeDashoffset = len * (1 - p);
      area.style.opacity = p;
      conv.textContent = lerp(18.4, 28.0, p).toFixed(1);
      ret.textContent = Math.round(lerp(22, 34, p));
    },
  });
  gsap.from('.delta', { y: 120, opacity: 0, rotateX: 12, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: '#learn', start: 'top 70%' } });
  gsap.from('.why .col p', { opacity: 0, x: -20, stagger: 0.06, scrollTrigger: { trigger: '.why', start: 'top 95%' } });
}

/* ── 07 CTA: the brain reassembles ───────────────────────────────────────── */
ScrollTrigger.create({
  trigger: '#cta', start: 'top bottom', end: 'center center', scrub: true,
  onUpdate: (self) => { if (self.isActive) { S.explode = (1 - self.progress) * 1.6; S.orbit = self.progress * 1.2; } },
});

/* ── cursor + magnetic buttons ───────────────────────────────────────────── */
{
  const cur = $('.cursor');
  const xTo = gsap.quickTo(cur, 'x', { duration: 0.35, ease: 'power3' }), yTo = gsap.quickTo(cur, 'y', { duration: 0.35, ease: 'power3' });
  window.addEventListener('pointermove', (e) => { xTo(e.clientX); yTo(e.clientY); });
  $$('a, button').forEach((el) => {
    el.addEventListener('pointerenter', () => cur.classList.add('hover'));
    el.addEventListener('pointerleave', () => cur.classList.remove('hover'));
  });
  $$('.magnetic').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * 0.3, y: (e.clientY - r.top - r.height / 2) * 0.4, duration: 0.5, ease: 'power3' });
    });
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)' }));
  });
}


/* ── chapter tracking (created after every pin so positions include pin spacing) ── */
$$('main > section, main > .mega').forEach((sec) => {
  ScrollTrigger.create({
    trigger: sec, start: 'top 55%', end: 'bottom 55%',
    onToggle: (self) => {
      if (!self.isActive) return;
      chapterEl.textContent = sec.dataset.chapter;
      applyPreset(sec.id);
    },
  });
  if (sec.classList.contains('light')) {
    ScrollTrigger.create({ trigger: sec, start: 'top 64px', end: 'bottom 64px', toggleClass: { targets: '.nav', className: 'on-light' } });
  }
});

if (reduced) { gsap.globalTimeline.timeScale(4); }
ScrollTrigger.sort();
ScrollTrigger.refresh();
window.addEventListener('load', () => ScrollTrigger.refresh());
