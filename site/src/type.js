// ─────────────────────────────────────────────────────────────────────────────
// Kinetic typography toolkit
//   splitChars  — words → characters (keeps <em>/<s>/<b>), gradient words get a
//                 per-character colour so they stay vivid while letters animate
//   flipIn      — 3D per-letter flip with depth, blur and an RGB-split flash
//   scramble    — HUD "decode" effect for mono labels
//   lightUp     — paragraph words brighten as you scroll (scrubbed)
//   megaBand    — giant outline type that slides with scroll and skews with speed
// ─────────────────────────────────────────────────────────────────────────────
import { gsap } from 'gsap';

const GRAD = ['#FF3D2E', '#FF7A00', '#FFC400'];
const GRAD_LIGHT = ['#FF2D1A', '#FF6A00', '#FF9500'];
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function gradAt(stops, t) {
  const seg = Math.min(stops.length - 2, Math.floor(t * (stops.length - 1)));
  const k = t * (stops.length - 1) - seg;
  const a = hex(stops[seg]), b = hex(stops[seg + 1]);
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;
}

export function splitChars(el) {
  const walk = (node) => {
    [...node.childNodes].forEach((ch) => {
      if (ch.nodeType === 3) {
        const frag = document.createDocumentFragment();
        ch.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          const w = document.createElement('span'); w.className = 'w';
          for (const c of part) { const s = document.createElement('span'); s.className = 'c'; s.textContent = c; w.appendChild(s); }
          frag.appendChild(w);
        });
        ch.replaceWith(frag);
      } else if (ch.nodeType === 1) walk(ch);
    });
  };
  walk(el);
  // per-character gradient for highlighted words
  const light = !!el.closest('.light');
  el.querySelectorAll('em').forEach((em) => {
    const cs = [...em.querySelectorAll('.c')];
    cs.forEach((c, i) => { c.style.color = gradAt(light ? GRAD_LIGHT : GRAD, cs.length > 1 ? i / (cs.length - 1) : 0); });
  });
  return [...el.querySelectorAll('.c')];
}

export function flipIn(chars, el, { delay = 0, stagger = 0.022, duration = 1.25 } = {}) {
  const tl = gsap.timeline({ delay });
  tl.fromTo(chars,
    { yPercent: 120, rotateX: -100, z: -160, opacity: 0, filter: 'blur(12px)' },
    { yPercent: 0, rotateX: 0, z: 0, opacity: 1, filter: 'blur(0px)', duration, ease: 'expo.out', stagger: { each: stagger } }, 0);
  if (el) {
    tl.fromTo(el,
      { textShadow: '-7px 0 rgba(255,0,170,0.95), 7px 0 rgba(0,229,255,0.95)' },
      { textShadow: '0px 0 rgba(255,0,170,0), 0px 0 rgba(0,229,255,0)', duration: 0.9, ease: 'power3.out', clearProps: 'textShadow' }, 0.15 + chars.length * stagger * 0.6);
  }
  return tl;
}

const GLYPHS = '█▓▒░<>/\\|#*+=01ABCDEFXZ';
export function scramble(el, { duration = 0.9, delay = 0 } = {}) {
  const nodes = [];
  const walk = (n) => n.childNodes.forEach((c) => (c.nodeType === 3 ? c.textContent.trim() && nodes.push(c) : walk(c)));
  walk(el);
  nodes.forEach((n) => { if (n.__final === undefined) n.__final = n.textContent; });
  const state = { p: 0 };
  return gsap.to(state, {
    p: 1, duration, delay, ease: 'none',
    onUpdate: () => {
      nodes.forEach((n) => {
        const f = n.__final;
        const shown = Math.floor(f.length * state.p);
        let out = f.slice(0, shown);
        for (let i = shown; i < f.length; i++) out += f[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        n.textContent = out;
      });
    },
    onComplete: () => nodes.forEach((n) => (n.textContent = n.__final)),
  });
}

export function splitWords(el) {
  const walk = (node) => {
    [...node.childNodes].forEach((ch) => {
      if (ch.nodeType === 3) {
        const frag = document.createDocumentFragment();
        ch.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          const s = document.createElement('span'); s.className = 'lw'; s.textContent = part; frag.appendChild(s);
        });
        ch.replaceWith(frag);
      } else if (ch.nodeType === 1) walk(ch);
    });
  };
  walk(el);
  return [...el.querySelectorAll('.lw')];
}

export function lightUp(el, ScrollTrigger) {
  const words = splitWords(el);
  gsap.fromTo(words, { opacity: 0.14, y: 6 }, {
    opacity: 1, y: 0, stagger: 0.05, ease: 'none',
    scrollTrigger: { trigger: el, start: 'top 88%', end: 'top 45%', scrub: true },
  });
  void ScrollTrigger;
}

// Giant outline type bands: position follows scroll, skew follows scroll velocity
export function megaBand(el, ScrollTrigger, getVelocity) {
  const track = el.querySelector('.mega-track');
  const dir = +el.dataset.dir || 1;
  gsap.fromTo(track, { xPercent: dir > 0 ? 0 : -50 }, {
    xPercent: dir > 0 ? -50 : 0, ease: 'none',
    scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true },
  });
  const skew = gsap.quickTo(track, 'skewX', { duration: 0.4, ease: 'power3' });
  gsap.ticker.add(() => skew(Math.max(-14, Math.min(14, -getVelocity() * 0.35))));
  void ScrollTrigger;
}
